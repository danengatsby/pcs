import { RouterProvider } from 'react-router-dom'
import { router } from './routes'
import { syncDocumentTitle } from './documentTitle'

syncDocumentTitle(router)

export function App() {
  return <RouterProvider router={router} />
}
