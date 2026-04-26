export interface CheckItem {
  id: string;
  task: string;
  required: boolean;
  type: 'toggle' | 'photo' | 'text';
  description?: string;
  expected_format?: string;
  instructions?: string;
}

export interface Checkpoint {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  status: 'pending' | 'completed' | 'missed';
  lastCheckedAt?: Date;
  check_items?: CheckItem[];
  // Benchmark fields for Learning Mode
  benchmark_travel_time?: number; // In seconds
  benchmark_work_duration?: number; // In seconds
  is_learning_mode?: boolean;
}

export interface Incident {
  id: string;
  checkpointId?: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  imageUrl?: string;
  createdAt: Date;
}

export interface Attendance {
  id: string;
  tenantId: string;
  guardId: string;
  type: 'check-in' | 'check-out';
  location: {
    lat: number;
    lon: number;
  };
  timestamp: Date;
  status: 'valid' | 'invalid';
}

export interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  plan: 'free' | 'pro' | 'enterprise';
  features_enabled?: {
    patrol: boolean;
    attendance: boolean;
    ai_analytics: boolean;
  };
}

// Stats types from SuperAdminService
export interface TenantHealth {
  score: number;
  status: 'Trial' | 'Free' | 'Enterprise' | 'At Risk';
  scansPerDay: number;
  incidentCount: number;
}

export interface UsageTimelineEvent {
  name: string;
  timestamp: string;
  type: 'registration' | 'first_staff' | 'first_checkpoint' | 'first_patrol';
}

export interface SuperAdminStats {
  growthVelocity: {
    daily: number;
    weekly: number;
    monthly: number;
    chartData: Array<{ name: string; value: number }>;
  };
  activeUsage: {
    onlineGuards: number;
    activePatrols: number;
    totalCheckpointsScannedToday: number;
    systemLoad: number;
  };
  revenueStream: {
    totalRevenue: number;
    monthlyRecurringRevenue: number;
    growth: number;
    revenueData: Array<{ name: string; value: number }>;
  };
  whaleAlerts: Array<{
    id: string;
    name: string;
    staffCount: number;
    checkpointCount: number;
    plan: string;
    potentialValue: string;
    score: number;
    contact?: {
      name: string;
      phone: string;
      location: string;
    };
  }>;
  smartNotifications: Array<{
    id: string;
    type: 'conversion_ready' | 'whale_detected';
    message: string;
    tenantId: string;
    tenantName: string;
    timestamp: string;
    priority: 'high' | 'medium';
  }>;
  tenantInsights: Record<string, {
    health: TenantHealth;
    timeline: UsageTimelineEvent[];
  }>;
  lastUpdated: string;
}

export interface Vendor {
  id: string;
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address?: string;
  manager_name?: string;
  score: number; // 0-100
  total_contracts: number;
  status: 'active' | 'suspended';
}

export interface SLAConfig {
  patrol_frequency_minutes: number;
  min_patrol_compliance: number; // % 
  max_incident_response_minutes: number;
  max_violations_per_month: number;
  penalty_per_violation: number;
  bonus_kpi_target: number;
}

export interface Contract {
  id: string;
  tenantId: string;
  vendorId: string;
  site_name: string;
  start_date: string;
  end_date: string;
  value: number;
  currency: string;
  guard_count_per_shift: number;
  status: 'active' | 'expired' | 'terminated';
  sla_config: SLAConfig;
}

export interface ComplianceScore {
  id: string;
  contractId: string;
  vendorId: string;
  month: string;
  patrol_rate: number;
  incident_rate: number;
  discipline_rate: number;
  total_score: number;
  violations_count: number;
}
