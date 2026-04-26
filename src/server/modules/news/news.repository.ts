import { db } from '../../core/db/prisma.js';

export class NewsRepository {
  static async getAll(page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;
    const news = await db.system().news.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' }
    });
    return news;
  }

  static async getBySlug(slug: string) {
    const news = await db.system().news.findUnique({
      where: { slug }
    });
    return news;
  }

  static async create(data: any) {
    const news = await db.system().news.create({
      data: {
        title: data.title,
        slug: data.slug,
        content: data.content,
        excerpt: data.excerpt,
        thumbnail: data.thumbnail,
        category: data.category,
        author: data.author,
        tags: data.tags,
        status: data.status || 'published',
        publishedAt: data.publishedAt ? new Date(data.publishedAt) : new Date(),
        seoTitle: data.seoTitle,
        seoDescription: data.seoDescription
      }
    });

    return news;
  }

  static async update(id: string, data: any) {
    const news = await db.system().news.update({
      where: { id },
      data: {
        title: data.title,
        slug: data.slug,
        content: data.content,
        excerpt: data.excerpt,
        thumbnail: data.thumbnail,
        category: data.category,
        author: data.author,
        tags: data.tags,
        status: data.status,
        publishedAt: data.publishedAt ? new Date(data.publishedAt) : undefined,
        seoTitle: data.seoTitle,
        seoDescription: data.seoDescription
      }
    });

    return news;
  }

  static async delete(id: string) {
    await db.system().news.delete({
      where: { id }
    });
  }
}

