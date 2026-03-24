import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { ArrowLeft, Save, Plus, Trash2, CheckCircle, XCircle, Download, User, Package, DollarSign } from 'lucide-react';
import { orderService, clientService } from '../services/api';
import { orderSchema, Order as OrderFormType, OrderItem as OrderItemFormType } from '../validators/order';
import { Order as OrderApiType, Client } from '../types';

type FormData = OrderFormType;

export default function OrderDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isNew = id === 'new';
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const { data: clients = [], isLoading: isLoadingClients } = useQuery<Client[]>({
    queryKey: ['clients'],
    queryFn: clientService.list,
  });

  const { data: orderData, isLoading: isLoadingOrder } = useQuery<OrderApiType>({
    queryKey: ['order', id],
    queryFn: () => orderService.getById(Number(id)),
    enabled: !isNew && !!id,
  });

  const createMutation = useMutation({
    mutationFn: orderService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success('Ordem criada com sucesso!');
      navigate('/orders');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao criar ordem');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<OrderFormType> }) =>
      orderService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      toast.success('Ordem atualizada com sucesso!');
      navigate('/orders');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao atualizar ordem');
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      orderService.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success('Status atualizado com sucesso!');
      setShowConfirmModal(false);
      setShowCancelModal(false);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao atualizar status');
      setShowConfirmModal(false);
      setShowCancelModal(false);
    },
  });

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, touchedFields },
    watch,
    setFocus,
  } = useForm<FormData>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      client_id: 0,
      description: '',
      notes: '',
      items: [],
    },
  });

  useEffect(() => {
    if (orderData) {
      reset({
        client_id: orderData.client_id,
        description: orderData.description,
        notes: orderData.notes || '',
        items: orderData.items.map(({ description, quantity, unit_price, type }) => ({
          description,
          quantity,
          unit_price,
          type,
        })),
      });
    }
  }, [orderData, reset]);

  useEffect(() => {
    const firstError = Object.keys(errors)[0] as keyof FormData;
    if (firstError) {
      setFocus(firstError);
    }
  }, [errors, setFocus]);

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const items = watch('items');
  const total = items?.reduce(
    (sum: number, item: OrderItemFormType) => sum + item.quantity * item.unit_price,
    0
  ) || 0;

  const onSubmit = (data: FormData) => {
    if (isNew) {
      createMutation.mutate(data);
    } else {
      updateMutation.mutate({ id: Number(id), data });
    }
  };

  const handleMarkAsFinished = () => {
    setShowConfirmModal(true);
  };

  const confirmMarkAsFinished = () => {
    if (!id || isNew) return;
    statusMutation.mutate({ id: Number(id), status: 'finished' });
  };

  const handleCancelOrder = () => {
    setShowCancelModal(true);
  };

  const confirmCancelOrder = () => {
    if (!id || isNew) return;
    statusMutation.mutate({ id: Number(id), status: 'canceled' });
  };

  const handleDownloadPDF = async () => {
    if (!id || isNew) {
      toast.error('Ordem ainda não foi criada');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/orders/${id}/pdf`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Erro ao gerar PDF');
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ordem-${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('PDF error:', error);
      toast.error(error instanceof Error ? error.message : 'Erro ao gerar PDF');
    }
  };

  const isLoading = isLoadingClients || (!isNew && isLoadingOrder);
  const isPending = createMutation.isPending || updateMutation.isPending || statusMutation.isPending;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/orders')}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition"
            title="Voltar"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <h1 className="text-3xl font-bold text-gray-900">
            {isNew ? 'Nova Ordem de Serviço' : `Ordem #${id}`}
          </h1>
        </div>
        {!isNew && (
          <button
            onClick={handleDownloadPDF}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 transition shadow-sm"
            title="Baixar PDF"
          >
            <Download className="h-5 w-5 mr-2" />
            PDF
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
        {/* Card de Informações Básicas */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 px-6 py-4">
            <h2 className="text-lg font-semibold text-white flex items-center">
              <User className="h-5 w-5 mr-2" />
              Informações Básicas
            </h2>
          </div>
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2 lg:col-span-1">
                <label htmlFor="client_id" className="block text-sm font-medium text-gray-700 mb-1">
                  Cliente <span className="text-red-500">*</span>
                </label>
                <select
                  id="client_id"
                  className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition ${
                    errors.client_id ? 'border-red-500' : touchedFields.client_id && 'border-green-500'
                  }`}
                  {...register('client_id', { valueAsNumber: true })}
                  disabled={!isNew}
                >
                  <option value={0}>Selecione um cliente</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
                {errors.client_id && (
                  <p className="mt-1 text-xs text-red-500">{errors.client_id.message}</p>
                )}
                {touchedFields.client_id && !errors.client_id && (
                  <p className="mt-1 text-xs text-green-500">✓ Válido</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
                Descrição do Serviço <span className="text-red-500">*</span>
              </label>
              <textarea
                id="description"
                rows={3}
                className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition ${
                  errors.description ? 'border-red-500' : touchedFields.description && 'border-green-500'
                }`}
                {...register('description')}
                disabled={!isNew}
              />
              {errors.description && (
                <p className="mt-1 text-xs text-red-500">{errors.description.message}</p>
              )}
              {touchedFields.description && !errors.description && (
                <p className="mt-1 text-xs text-green-500">✓ Válido</p>
              )}
            </div>

            <div>
              <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
                Observações
              </label>
              <textarea
                id="notes"
                rows={2}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                {...register('notes')}
                disabled={!isNew}
              />
            </div>
          </div>
        </div>

        {/* Card de Itens / Serviços */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 px-6 py-4 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-white flex items-center">
              <Package className="h-5 w-5 mr-2" />
              Itens / Serviços
            </h2>
            {isNew && (
              <button
                type="button"
                onClick={() => append({ description: '', quantity: 1, unit_price: 0, type: 'service' })}
                className="inline-flex items-center px-3 py-1.5 bg-indigo-500 text-white text-sm font-medium rounded-lg hover:bg-indigo-400 transition"
              >
                <Plus className="h-4 w-4 mr-1" />
                Adicionar Item
              </button>
            )}
          </div>
          <div className="p-6">
            {fields.length === 0 ? (
              <p className="text-center text-gray-500 py-8">Nenhum item adicionado.</p>
            ) : (
              <div className="space-y-4">
                {fields.map((field, index) => (
                  <div key={field.id} className="flex flex-wrap items-end gap-4 border-b border-gray-200 pb-4 last:border-0">
                    <div className="flex-1 min-w-[200px]">
                      <label className="block text-xs font-medium text-gray-500 mb-1">Descrição *</label>
                      <input
                        type="text"
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition ${
                          errors.items?.[index]?.description ? 'border-red-500' : 'border-gray-300'
                        }`}
                        {...register(`items.${index}.description`)}
                        disabled={!isNew}
                      />
                    </div>
                    <div className="w-24">
                      <label className="block text-xs font-medium text-gray-500 mb-1">Qtd *</label>
                      <input
                        type="number"
                        step="0.01"
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition ${
                          errors.items?.[index]?.quantity ? 'border-red-500' : 'border-gray-300'
                        }`}
                        {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                        disabled={!isNew}
                      />
                    </div>
                    <div className="w-32">
                      <label className="block text-xs font-medium text-gray-500 mb-1">Preço Unit. *</label>
                      <input
                        type="number"
                        step="0.01"
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition ${
                          errors.items?.[index]?.unit_price ? 'border-red-500' : 'border-gray-300'
                        }`}
                        {...register(`items.${index}.unit_price`, { valueAsNumber: true })}
                        disabled={!isNew}
                      />
                    </div>
                    <div className="w-28">
                      <label className="block text-xs font-medium text-gray-500 mb-1">Tipo</label>
                      <select
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                        {...register(`items.${index}.type`)}
                        disabled={!isNew}
                      >
                        <option value="service">Serviço</option>
                        <option value="part">Peça</option>
                      </select>
                    </div>
                    {isNew && (
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                        title="Remover item"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {errors.items && !Array.isArray(errors.items) && (
              <p className="mt-2 text-sm text-red-500">{errors.items.message}</p>
            )}

            <div className="flex justify-end mt-6 pt-4 border-t border-gray-200">
              <p className="text-xl font-bold text-gray-900 flex items-center">
                <DollarSign className="h-5 w-5 mr-1 text-indigo-600" />
                Total: R$ {total.toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        {/* Botões de ação */}
        <div className="flex flex-wrap justify-end gap-4">
          {!isNew && orderData?.status !== 'finished' && orderData?.status !== 'canceled' && (
            <>
              <button
                type="button"
                onClick={handleCancelOrder}
                disabled={statusMutation.isPending}
                className="inline-flex items-center px-6 py-3 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 focus:ring-4 focus:ring-red-300 transition disabled:opacity-50 shadow-sm"
              >
                {statusMutation.isPending ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                    Cancelando...
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 mr-2" />
                    Cancelar Ordem
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleMarkAsFinished}
                disabled={statusMutation.isPending}
                className="inline-flex items-center px-6 py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 focus:ring-4 focus:ring-green-300 transition disabled:opacity-50 shadow-sm"
              >
                {statusMutation.isPending ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                    Concluindo...
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-5 w-5 mr-2" />
                    Marcar como Concluída
                  </>
                )}
              </button>
            </>
          )}
          {(isNew || (orderData?.status !== 'finished' && orderData?.status !== 'canceled')) && (
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center px-6 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-300 transition disabled:opacity-50 shadow-sm"
            >
              {isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                  {isNew ? 'Criando...' : 'Atualizando...'}
                </>
              ) : (
                <>
                  <Save className="h-5 w-5 mr-2" />
                  {isNew ? 'Criar Ordem' : 'Atualizar Ordem'}
                </>
              )}
            </button>
          )}
        </div>
      </form>

      {/* Modal de confirmação para conclusão */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          onKeyDown={(e) => e.key === 'Escape' && setShowConfirmModal(false)}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-2">Confirmar conclusão</h3>
              <p className="text-gray-600">
                Deseja marcar esta ordem como concluída? Esta ação não pode ser desfeita.
              </p>
            </div>
            <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-100 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmMarkAsFinished}
                disabled={statusMutation.isPending}
                className="inline-flex items-center px-4 py-2 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition disabled:opacity-50"
                autoFocus
              >
                {statusMutation.isPending ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmação para cancelamento */}
      {showCancelModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          onKeyDown={(e) => e.key === 'Escape' && setShowCancelModal(false)}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-2">Confirmar cancelamento</h3>
              <p className="text-gray-600">
                Deseja cancelar esta ordem? Esta ação não pode ser desfeita.
              </p>
            </div>
            <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-100 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmCancelOrder}
                disabled={statusMutation.isPending}
                className="inline-flex items-center px-4 py-2 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 transition disabled:opacity-50"
                autoFocus
              >
                {statusMutation.isPending ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : 'Confirmar Cancelamento'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}