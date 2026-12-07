import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Layout } from './components/Layout'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ScadenzePage } from './pages/ScadenzePage'
import { ClientiPage } from './pages/ClientiPage'
import { ClienteDetailPage } from './pages/ClienteDetailPage'
import { ClienteFormPage } from './pages/ClienteFormPage'
import { AbbonamentoFormPage } from './pages/AbbonamentoFormPage'
import { ImpostazioniPage } from './pages/ImpostazioniPage'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registrati" element={<RegisterPage />} />

        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<ScadenzePage />} />
          <Route path="/clienti" element={<ClientiPage />} />
          <Route path="/clienti/nuovo" element={<ClienteFormPage />} />
          <Route path="/clienti/:id" element={<ClienteDetailPage />} />
          <Route path="/clienti/:id/modifica" element={<ClienteFormPage />} />
          <Route path="/abbonamenti/nuovo" element={<AbbonamentoFormPage />} />
          <Route path="/abbonamenti/:id/modifica" element={<AbbonamentoFormPage />} />
          <Route path="/impostazioni" element={<ImpostazioniPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
