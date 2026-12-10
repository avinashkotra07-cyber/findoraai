export interface ApiUser {
  id: string;
  email: string;
  fullName: string;
  role: "user" | "admin";
}

export interface ApiZone {
  id: string;
  name: string;
  buildingCode: string;
  latitude: number;
  longitude: number;
  deskLocation: string;
}

export interface ApiItem {
  id: string;
  reporterId: string;
  type: "lost" | "found";
  title: string;
  description: string;
  category: string;
  color: string | null;
  brand: string | null;
  aiAttributes: {
    distinguishingFeatures?: string[];
    keywords?: string[];
    summary?: string;
  } | null;
  hasImage: boolean;
  imageUrl: string | null;
  zoneId: string;
  zone: Pick<ApiZone, "id" | "name" | "buildingCode" | "deskLocation"> | null;
  occurredAt: string;
  status: string;
  isMasked: boolean;
  createdAt: string;
}

export interface ApiMatch {
  id: string;
  lostItemId: string;
  foundItemId: string;
  similarityScore: number;
  spatiotemporalScore: number;
  overallConfidence: number;
  matchReasoning: string;
  status: "suggested" | "verifying" | "verified" | "approved" | "rejected";
  createdAt: string;
  updatedAt: string;
  lostItem: ApiItem;
  foundItem: ApiItem;
  verifications: Array<{
    id: string;
    status: string;
    aiScore: number | null;
    createdAt: string;
  }>;
  handoverToken: {
    id: string;
    pinCode: string;
    qrPayload: string;
    expiresAt: string;
    redeemedAt: string | null;
  } | null;
}

export interface ApiNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  relatedMatchId: string | null;
  isRead: boolean;
  createdAt: string;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(!isFormData ? { "Content-Type": "application/json" } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data?.error?.message || `Request failed with status ${res.status}`;
    throw new Error(msg);
  }

  return data as T;
}
