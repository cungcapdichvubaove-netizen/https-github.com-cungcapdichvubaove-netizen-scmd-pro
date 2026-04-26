import puppeteer, { Browser, Page, HTTPRequest } from 'puppeteer';
import { logger } from '../../core/logger/index.js';

const ALLOWED_REPORT_DOMAINS = [
  'app.scmdpro.com',
  'staging.scmdpro.com',
];

function isUrlAllowed(urlStr: string): boolean {
  try {
    const url = new URL(urlStr);
    if (url.protocol !== 'https:') return false;
    return ALLOWED_REPORT_DOMAINS.some(domain =>
      url.hostname === domain || url.hostname.endsWith(`.${domain}`)
    );
  } catch {
    return false;
  }
}

export class PuppeteerService {
  private static browser: Browser | null = null;
  private static MAX_AGE = 30 * 60 * 1000; // Recycler browser every 30 mins
  private static lastLaunch = 0;

  private static async getBrowser(): Promise<Browser> {
    const now = Date.now();
    if (this.browser && (now - this.lastLaunch > this.MAX_AGE)) {
      logger.info('Recycling puppeteer browser for memory health');
      await this.browser.close();
      this.browser = null;
    }

    if (!this.browser) {
      // Resource Safety: Only launch if memory is healthy
      const memory = process.memoryUsage();
      const heapUsedMB = memory.heapUsed / 1024 / 1024;
      if (heapUsedMB > 800) { // Safety threshold for 1GB container
        logger.error({ heapUsedMB }, 'CRITICAL: High memory usage, puppeteer launch deferred to prevent crash');
        throw new Error('SYSTEM_BUSY: High resource usage. Please try again later.');
      }

      this.browser = await puppeteer.launch({
        args: [
          '--no-sandbox', 
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage', // Critical for container environments
          '--disable-gpu'
        ],
        headless: true
      });
      this.lastLaunch = now;
    }
    return this.browser;
  }

  static async generatePDF(url: string, options: any = {}) {
    logger.info({ url }, 'Generating PDF');

    // FIX 5.3: SSRF Protection. Xác thực URL trước khi khởi chạy headless browser, ngăn chặn hacker load local files hoặc metadata backend.
    if (!isUrlAllowed(url)) {
       throw new Error('SECURITY_VIOLATION: The requested URL is not allowed for PDF rendering.');
    }

    const browser = await this.getBrowser();
    const page: Page = await browser.newPage();
    
    // Absolute task timeout (45s) to prevent stalled processes
    const taskTimeout = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('PUPPETEER_ABSOLUTE_TIMEOUT')), 45000)
    );

    try {
      return await Promise.race([
        (async () => {
          const timeout = 30000;
          page.setDefaultNavigationTimeout(timeout);
          page.setDefaultTimeout(timeout);

          await page.setRequestInterception(true);
          page.on('request', (request: HTTPRequest) => {
            if (request.isNavigationRequest() && !isUrlAllowed(request.url())) {
              logger.warn({ blockedUrl: request.url() }, 'Blocked illegal redirect/navigation');
              request.abort();
            } else {
              request.continue();
            }
          });

          await page.goto(url, { waitUntil: 'networkidle0' });
          return await page.pdf({ format: 'A4', ...options });
        })(),
        taskTimeout
      ]) as Buffer;
    } catch (err) {
      logger.error({ err, url }, 'Puppeteer generatePDF failed');
      throw err;
    } finally {
      await page.close().catch(() => {});
    }
  }

  static async screenshot(url: string) {
    logger.info({ url }, 'Taking screenshot');

    // FIX 5.3: SSRF Protection cho screenshot.
    if (!isUrlAllowed(url)) {
       throw new Error('SECURITY_VIOLATION: The requested URL is not allowed for screenshot rendering.');
    }

    const browser = await this.getBrowser();
    const page: Page = await browser.newPage();
    
    try {
      const timeout = 20000;
      page.setDefaultNavigationTimeout(timeout);
      page.setDefaultTimeout(timeout);

      // Bug-V2-07: Block non-whitelisted redirects
      await page.setRequestInterception(true);
      page.on('request', (request: HTTPRequest) => {
        if (request.isNavigationRequest() && !isUrlAllowed(request.url())) {
          logger.warn({ blockedUrl: request.url() }, 'Blocked illegal redirect/navigation');
          request.abort();
        } else {
          request.continue();
        }
      });

      await page.goto(url, { waitUntil: 'networkidle0' });
      const screenshot = await page.screenshot({ fullPage: true });
      return screenshot;
    } finally {
      await page.close();
    }
  }
}

