import { useQuery } from '@tanstack/react-query';
import { 
  Users, 
  FileText, 
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle
} from 'lucide-react';
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { dashboardService, DashboardStats } from '../services/api';

const COLORS = ['#4f46e5', '#f59e0b', '#10b981', '#ef4444'];

export default function Dashboard() {
  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboard'],
    queryFn: dashboardService.stats,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500">Carregando dashboard...</p>
        </div>
      </div>
    );
  }

  if (!stats) {
    return <div className="p-8 text-center text-gray-500">Nenhum dado disponível</div>;
  }

  const cards = [
    { name: 'Total de Clientes', value: stats.totalClients, icon: Users, bgLight: 'bg-blue-50', textColor: 'text-blue-700' },
    { name: 'Ordens Abertas', value: stats.openOrders, icon: FileText, bgLight: 'bg-yellow-50', textColor: 'text-yellow-700' },
    { name: 'Em Andamento', value: stats.inProgressOrders, icon: Clock, bgLight: 'bg-indigo-50', textColor: 'text-indigo-700' },
    { name: 'Concluídas', value: stats.finishedOrders, icon: CheckCircle, bgLight: 'bg-green-50', textColor: 'text-green-700' },
    { name: 'Canceladas', value: stats.canceledOrders, icon: XCircle, bgLight: 'bg-red-50', textColor: 'text-red-700' },
    { name: 'Receita Total', value: `R$ ${stats.revenue.toFixed(2)}`, icon: DollarSign, bgLight: 'bg-purple-50', textColor: 'text-purple-700' },
  ];

  const monthlyData = stats.monthlyData || [
    { month: 'Jan', orders: 0, revenue: 0 },
    { month: 'Fev', orders: 0, revenue: 0 },
    { month: 'Mar', orders: 0, revenue: 0 },
    { month: 'Abr', orders: 0, revenue: 0 },
    { month: 'Mai', orders: 0, revenue: 0 },
    { month: 'Jun', orders: 0, revenue: 0 },
  ];

  const statusData = stats.statusData || [
    { name: 'Abertas', value: 0 },
    { name: 'Em Andamento', value: 0 },
    { name: 'Concluídas', value: 0 },
    { name: 'Canceladas', value: 0 },
  ];

  return (
    <div className="space-y-8 p-4 md:p-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">Visão geral do seu negócio</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.name}
              className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`p-3 rounded-lg ${card.bgLight}`}>
                  <Icon className={`h-6 w-6 ${card.textColor}`} />
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">{card.value}</p>
              <p className="text-sm text-gray-500 mt-1">{card.name}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Evolução Mensal */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Evolução Mensal</h3>
            <TrendingUp className="h-5 w-5 text-gray-400" />
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData}>
                <defs>
                  <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.1}/>
                  </linearGradient>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip />
                <Legend />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="orders"
                  name="Ordens"
                  stroke="#4f46e5"
                  fillOpacity={1}
                  fill="url(#colorOrders)"
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="revenue"
                  name="Receita (R$)"
                  stroke="#10b981"
                  fillOpacity={1}
                  fill="url(#colorRevenue)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ordens por Status */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Ordens por Status</h3>
          </div>
          <div className="h-80 flex items-center justify-center">
            {statusData.every(item => item.value === 0) ? (
              <div className="text-center text-gray-400">
                <p>Nenhum dado disponível</p>
                <p className="text-sm mt-2">As ordens aparecerão aqui quando criadas</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    labelLine={true}
                    label={(entry) => {
                      if (entry.value === 0) return null;
                      return `${entry.name} ${(entry.percent! * 100).toFixed(0)}%`;
                    }}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    paddingAngle={2}
                  >
                    {statusData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number | undefined) => {
                      if (value === undefined) return ['0', 'Ordens'];
                      return [`${value}`, 'Ordens'];
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Ordens por Mês */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Ordens por Mês</h3>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="orders" name="Ordens" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Métricas rápidas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl shadow-lg p-6 text-white">
          <p className="text-indigo-100 text-sm">Taxa de Conclusão</p>
          <p className="text-3xl font-bold mt-1">
            {stats.finishedOrders > 0 
              ? `${((stats.finishedOrders / (stats.openOrders + stats.inProgressOrders + stats.finishedOrders + stats.canceledOrders)) * 100).toFixed(1)}%`
              : '0%'
            }
          </p>
        </div>
        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg p-6 text-white">
          <p className="text-green-100 text-sm">Ticket Médio</p>
          <p className="text-3xl font-bold mt-1">
            R$ {(stats.finishedOrders > 0 ? (stats.revenue / stats.finishedOrders) : 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl shadow-lg p-6 text-white">
          <p className="text-purple-100 text-sm">Ordens Ativas</p>
          <p className="text-3xl font-bold mt-1">{stats.openOrders + stats.inProgressOrders}</p>
        </div>
      </div>
    </div>
  );
}