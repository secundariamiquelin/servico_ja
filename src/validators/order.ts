import { z } from 'zod';

export const orderItemSchema = z.object({
  description: z.string().min(1, 'Descrição obrigatória'),
  quantity: z.number().positive('Quantidade deve ser positiva'),
  unit_price: z.number().nonnegative('Preço não pode ser negativo'),
  type: z.enum(['service', 'part']), // removido .default()
});

export const orderSchema = z.object({
  client_id: z.number().positive('Cliente é obrigatório'),
  description: z.string().min(1, 'Descrição obrigatória'),
  notes: z.string().optional(),
  items: z.array(orderItemSchema).min(1, 'Adicione pelo menos um item'),
});

export type Order = z.infer<typeof orderSchema>;
export type OrderItem = z.infer<typeof orderItemSchema>;