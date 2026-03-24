import { z } from 'zod';

export const clientSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(100),
  email: z.string().email('Email inválido').optional().nullable(),
  phone: z.string().optional().nullable(),
  tax_id: z.string().optional().nullable(),   // <-- ADICIONE ESTA LINHA
  address: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export type Client = z.infer<typeof clientSchema>;