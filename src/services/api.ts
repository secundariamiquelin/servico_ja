import { Client, Order } from '../types'; // Importa dos tipos corretos (com id)

// Interface para os dados do dashboard
export interface DashboardStats {
  totalClients: number;
  openOrders: number;
  inProgressOrders: number;
  finishedOrders: number;
  canceledOrders: number;
  revenue: number;
  monthlyData: {
    month: string;
    orders: number;
    revenue: number;
  }[];
  statusData: {
    name: string;
    value: number;
  }[];
  recentActivities: {
    description: string;
    time: string;
  }[];
}

const API_BASE = '/api';

async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || 'Erro na requisição');
  }

  if (res.status === 204) return {} as T;
  return res.json();
}

export const clientService = {
  list: () => apiFetch<Client[]>('/clients'),
  create: (data: Partial<Client>) =>
    apiFetch<Client>('/clients', { method: 'POST', body: JSON.stringify(data) }),
  delete: (id: number) => apiFetch<{ message: string }>(`/clients/${id}`, { method: 'DELETE' }),
};

export const orderService = {
  list: () => apiFetch<Order[]>('/orders'),
  getById: (id: number) => apiFetch<Order>(`/orders/${id}`),
  create: (data: Partial<Order>) =>
    apiFetch<Order>('/orders', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Order>) =>
    apiFetch<Order>(`/orders/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number) => apiFetch<{ message: string }>(`/orders/${id}`, { method: 'DELETE' }),
  updateStatus: (id: number, status: string) =>
    apiFetch(`/orders/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
  downloadPdf: (id: number): Promise<Blob> => {
    const token = localStorage.getItem('token');
    return fetch(`${API_BASE}/orders/${id}/pdf`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then(res => {
      if (!res.ok) throw new Error('Erro ao baixar PDF');
      return res.blob();
    });
  },
};

export const dashboardService = {
  stats: () => apiFetch<DashboardStats>('/dashboard'),
};