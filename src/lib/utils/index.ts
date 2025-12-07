import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return 'N/A';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return 'N/A';
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(date: string | null | undefined): string {
  if (!date) return 'N/A';
  return new Date(date).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// State-specific fee calculations
export function calculateFee(state: string, amount: number): { fee: number; percentage: number; capped: boolean } {
  switch (state) {
    case 'NC': {
      // NC: Max 20% or $1,000, whichever is LESS
      const twentyPercent = amount * 0.2;
      const fee = Math.min(twentyPercent, 1000);
      return {
        fee,
        percentage: (fee / amount) * 100,
        capped: twentyPercent > 1000,
      };
    }
    case 'SC': {
      // SC: Max 15%
      return {
        fee: amount * 0.15,
        percentage: 15,
        capped: false,
      };
    }
    case 'WV': {
      // WV: No limit, use standard 25%
      return {
        fee: amount * 0.25,
        percentage: 25,
        capped: false,
      };
    }
    default:
      return {
        fee: amount * 0.2,
        percentage: 20,
        capped: false,
      };
  }
}

// Check if SC property is past the 24-month waiting period
export function isSCPropertyEligible(dateReported: string | null | undefined): boolean {
  if (!dateReported) return false;
  const reportedDate = new Date(dateReported);
  const waitingPeriodEnd = new Date(reportedDate);
  waitingPeriodEnd.setMonth(waitingPeriodEnd.getMonth() + 24);
  return new Date() >= waitingPeriodEnd;
}

export function getSCEligibilityDate(dateReported: string | null | undefined): Date | null {
  if (!dateReported) return null;
  const reportedDate = new Date(dateReported);
  const eligibilityDate = new Date(reportedDate);
  eligibilityDate.setMonth(eligibilityDate.getMonth() + 24);
  return eligibilityDate;
}

// Status display helpers
export const leadStatusLabels: Record<string, string> = {
  new: 'New',
  researching: 'Researching',
  contacted: 'Contacted',
  interested: 'Interested',
  contract_sent: 'Contract Sent',
  contract_signed: 'Contract Signed',
  claim_filed: 'Claim Filed',
  claim_approved: 'Claim Approved',
  paid: 'Paid',
  closed_lost: 'Closed Lost',
};

export const leadStatusColors: Record<string, string> = {
  new: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
  researching: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
  contacted: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  interested: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
  contract_sent: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300',
  contract_signed: 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-300',
  claim_filed: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-300',
  claim_approved: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-300',
  closed_lost: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
};

export const claimStatusLabels: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under Review',
  additional_docs_needed: 'Docs Needed',
  approved: 'Approved',
  denied: 'Denied',
  paid: 'Paid',
};

export const claimStatusColors: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300',
  submitted: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
  under_review: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  additional_docs_needed: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
  approved: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  denied: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-300',
};

export const taskStatusLabels: Record<string, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const priorityLabels: Record<number, string> = {
  1: 'Critical',
  2: 'High',
  3: 'Medium',
  4: 'Low',
  5: 'Very Low',
};

export const priorityColors: Record<number, string> = {
  1: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  2: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
  3: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  4: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
  5: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300',
};

export const stateInfo: Record<string, { maxFee: string; requirements: string[]; waitingPeriod?: number }> = {
  NC: {
    maxFee: '20% or $1,000 (whichever is less)',
    requirements: [
      'Licensed Private Investigator required',
      'Annual registration with NC Dept of State Treasurer ($100)',
      'Cannot serve as personal representative of estates',
    ],
  },
  SC: {
    maxFee: '15%',
    requirements: ['24-month waiting period before contacting owners'],
    waitingPeriod: 24,
  },
  WV: {
    maxFee: 'No limit (market standard 20-35%)',
    requirements: ['No licensing requirements', 'No waiting period'],
  },
};
