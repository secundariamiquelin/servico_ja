// src/types/index.ts
export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  company_id: number;
}

export interface Client {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  tax_id?: string;      // <-- novo campo CPF/CNPJ
  address?: string;
  notes?: string;
}

export interface OrderItem {
  id?: number;
  description: string;
  quantity: number;
  unit_price: number;
  total_price?: number; // opcional, calculado no backend
  type: 'service' | 'part';
}

export interface Order {
  id: number;
  client_id: number;
  client_name?: string;
  status: 'open' | 'in_progress' | 'finished' | 'canceled';
  description: string;
  notes?: string;
  total_amount: number;
  created_at: string;
  items: OrderItem[];
}