export interface OrgRef {
  orgId: string;
  slug: string;
  name: string;
  role: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface OrgBranding {
  logoUrl?: string;
  primary: string;
  primarySoft: string;
  secondary: string;
  background: string;
  card: string;
  foreground: string;
  accent: string;
  fontHeading: string;
  fontBody: string;
}

export interface Letterhead {
  fullName?: string;
  cnpj?: string;
  oab?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
}

export interface CurrentOrg {
  id: string;
  slug: string;
  name: string;
  plan: string;
  branding: OrgBranding;
  features: Record<string, boolean>;
  letterhead?: Letterhead | null;
  role: string;
}

export interface Client {
  id: string;
  type: string;
  name: string;
  document?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  userId?: string | null;
}

export interface DocTemplate {
  id: string;
  name: string;
  category: string;
  body: string;
  createdAt?: string;
}

export interface Member {
  userId: string;
  name: string;
  email: string;
  role: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  usageCount?: number;
}

export interface ProcessRow {
  id: string;
  cnjNumber?: string | null;
  tags?: Tag[];
  court?: string | null;
  comarca?: string | null;
  vara?: string | null;
  classe?: string | null;
  assunto?: string | null;
  area?: string | null;
  instancia?: string | null;
  fase?: string | null;
  polo?: string | null;
  status: string;
  valueCents?: number | null;
  dataDistribuicao?: string | null;
  observacoes?: string | null;
  clientId?: string | null;
  responsibleUserId?: string | null;
}

export interface Party {
  id: string;
  role: string;
  name: string;
  document?: string | null;
  notes?: string | null;
}

export interface Movement {
  id: string;
  date: string;
  title: string;
  description?: string | null;
  source: string;
  meta?: { codigo?: number; orgao?: string; complementos?: string[] } | null;
}

export interface ProcessDetail extends ProcessRow {
  client: Client | null;
  parties: Party[];
  movements: Movement[];
}

export interface Deadline {
  id: string;
  title: string;
  description?: string | null;
  processId?: string | null;
  publicationId?: string | null;
  startDate?: string | null;
  dueDate: string;
  businessDays?: number | null;
  fatal: boolean;
  priority: string;
  status: string;
  responsibleUserId?: string | null;
  remaining?: number | null;
}

export interface Publication {
  id: string;
  date: string;
  source: string;
  oabMonitored?: string | null;
  content: string;
  processId?: string | null;
  status: string;
}

export interface Hearing {
  id: string;
  processId?: string | null;
  responsibleUserId?: string | null;
  type: string;
  mode: string;
  scheduledAt: string;
  location?: string | null;
  status: string;
  attended?: boolean | null;
  outcome?: string | null;
}

export interface FinancialEntry {
  id: string;
  clientId?: string | null;
  processId?: string | null;
  type: string;
  category: string;
  description: string;
  amountCents: number;
  dueDate?: string | null;
  paidDate?: string | null;
  status: string;
  paymentMethod?: string | null;
  responsibleUserId?: string | null;
  createdAt: string;
}

export interface AdvisoryMatter {
  id: string;
  clientId?: string | null;
  responsibleUserId?: string | null;
  title: string;
  type: string;
  area?: string | null;
  origin?: string;
  lastMessageSide?: string | null;
  status: string;
  priority: string;
  dueDate?: string | null;
  deliveredAt?: string | null;
  description?: string | null;
  valueCents?: number | null;
  createdAt: string;
}

export interface AdvisoryMessage {
  id: string;
  matterId: string;
  authorUserId?: string | null;
  side: string; // 'cliente' | 'escritorio'
  body: string;
  createdAt: string;
}

export interface DocumentMeta {
  id: string;
  processId?: string | null;
  clientId?: string | null;
  name: string;
  category: string;
  tags?: string[] | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  editable?: boolean | null;
  signatureStatus?: string;
  signedAt?: string | null;
  signerName?: string | null;
  uploadedByUserId?: string | null;
  createdAt: string;
}
