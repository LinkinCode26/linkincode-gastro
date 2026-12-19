import { Navigate, Route, Routes } from 'react-router-dom'
import IngredientHistory from './IngredientHistory.jsx'
import MarginHome from './MarginHome.jsx'
import SimulatorPage from './SimulatorPage.jsx'

export default function MarginRoutes() {
  return (
    <Routes>
      <Route index element={<MarginHome />} />
      <Route path="simulador" element={<SimulatorPage />} />
      <Route path="historial" element={<IngredientHistory />} />
      <Route path="*" element={<Navigate to="/margin" replace />} />
    </Routes>
  )
}