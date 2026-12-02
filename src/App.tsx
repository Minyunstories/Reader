import { Route, Routes } from 'react-router-dom'
import { Library } from './ui/Library'
import { SettingsPage } from './ui/SettingsPage'
import { StoryPage } from './ui/StoryPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Library />} />
      <Route path="/g/:id" element={<StoryPage />} />
      <Route path="/einstellungen" element={<SettingsPage />} />
      <Route path="*" element={<Library />} />
    </Routes>
  )
}
