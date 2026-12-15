export const BLOOD_GROUPS = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export type DonorStatus = "pending" | "verified" | "rejected";
export type Urgency = "critical" | "urgent" | "planned";
export type Wave = 1 | 2 | 3;

export interface District {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface Clinic {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  active: boolean;
}

export interface DonorDocument {
  name: string;
  type: string;
  size: number;
  /** data URL — только в демо-режиме; в бою файл лежит в приватном бакете Supabase */
  dataUrl?: string;
}

export interface Donor {
  id: string;
  name: string;
  phone: string;
  telegram?: string;
  /** Привязка к Telegram-боту: chat_id и HMAC-подпись сервера */
  tgChatId?: number;
  tgSig?: string;
  bloodGroup: BloodGroup;
  districtId: string;
  /** Примерная точка: центр района + небольшой шум, без точного адреса */
  lat: number;
  lng: number;
  lastDonationAt: number | null;
  cooldownUntil: number | null;
  softLockUntil: number | null;
  softLockRequestId: string | null;
  ready: boolean;
  status: DonorStatus;
  rejectReason?: string;
  document: DonorDocument | null;
  createdAt: number;
}

export type ResponseStatus = "responded" | "donated" | "declined" | "expired";

export interface DonorResponse {
  id: string;
  requestId: string;
  donorId: string;
  status: ResponseStatus;
  createdAt: number;
  confirmedAt?: number;
  confirmedBy?: "donor" | "coordinator";
}

export type RequestStatus = "open" | "closed" | "cancelled";

export interface BloodRequest {
  id: string;
  patientName: string;
  bloodGroup: BloodGroup;
  units: number;
  clinicId: string;
  urgency: Urgency;
  requesterName: string;
  phone: string;
  status: RequestStatus;
  wave: Wave;
  createdAt: number;
  waveStartedAt: number;
}

export interface Notification {
  id: string;
  donorId: string;
  requestId: string;
  wave: Wave;
  at: number;
  channel: "telegram";
  distanceKm: number;
}

export interface DemoState {
  version: number;
  timeOffsetMs: number;
  clinics: Clinic[];
  donors: Donor[];
  requests: BloodRequest[];
  responses: DonorResponse[];
  notifications: Notification[];
  session: { donorId: string | null; requesterPhone: string | null };
}
