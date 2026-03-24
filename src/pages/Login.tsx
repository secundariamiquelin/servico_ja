import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, CheckCircle } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        throw new Error('Credenciais inválidas');
      }

      const data = await response.json();
      login(data.token, data.user);
      
      navigate('/');
    } catch (err) {
      setError('E-mail ou senha incorretos. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = () => {
    setEmail('admin@tech.com');
    setPassword('password123');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-indigo-50 flex items-center justify-center p-4">
      <div className="max-w-6xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden grid md:grid-cols-2">
        {/* Coluna da esquerda - Branding e benefícios */}
        <div className="bg-indigo-600 p-8 md:p-12 text-white flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 mb-8">
              <ClipboardList className="h-10 w-10" />
              <span className="text-3xl font-bold">ServiçoJá</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Gerencie suas ordens de serviço com eficiência
            </h2>
            <p className="text-indigo-100 text-lg mb-8">
              A plataforma completa para técnicos e profissionais de manutenção.
            </p>
            <div className="space-y-4">
              <div className="flex items-center space-x-3">
                <CheckCircle className="h-6 w-6 text-indigo-200" />
                <span>Cadastro rápido de clientes e equipamentos</span>
              </div>
              <div className="flex items-center space-x-3">
                <CheckCircle className="h-6 w-6 text-indigo-200" />
                <span>Acompanhamento em tempo real do status das ordens</span>
              </div>
              <div className="flex items-center space-x-3">
                <CheckCircle className="h-6 w-6 text-indigo-200" />
                <span>Geração de PDF e histórico completo</span>
              </div>
            </div>
          </div>
          <div className="mt-8 text-indigo-200 text-sm">
            © 2025 ServiçoJá. Todos os direitos reservados.
          </div>
        </div>

        {/* Coluna da direita - Formulário de login */}
        <div className="p-8 md:p-12">
          <div className="max-w-sm mx-auto w-full">
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Bem-vindo de volta</h3>
            <p className="text-gray-500 mb-8">
              Faça login para acessar sua conta.
            </p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                  E-mail
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                  Senha
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <input
                    id="remember"
                    type="checkbox"
                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  <label htmlFor="remember" className="ml-2 block text-sm text-gray-700">
                    Lembrar-me
                  </label>
                </div>
                <div className="text-sm">
                  <a href="#" className="font-medium text-indigo-600 hover:text-indigo-500">
                    Esqueceu a senha?
                  </a>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-indigo-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-300 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Entrando...' : 'Entrar'}
              </button>
            </form>

            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-600 font-medium mb-2">Acesso de demonstração:</p>
              <div className="space-y-2">
                <p className="text-sm text-gray-500">
                  Use as credenciais abaixo para explorar o sistema.
                </p>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-xs bg-white px-2 py-1 rounded border">admin@tech.com</span>
                    <span className="mx-2 text-gray-400">/</span>
                    <span className="font-mono text-xs bg-white px-2 py-1 rounded border">password123</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDemoLogin}
                    className="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                  >
                    Preencher
                  </button>
                </div>
              </div>
            </div>

            <p className="mt-6 text-center text-sm text-gray-500">
              Não tem uma conta?{' '}
              <a href="#" className="font-medium text-indigo-600 hover:text-indigo-500">
                Solicite acesso
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}