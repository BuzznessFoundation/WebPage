import { createBrowserRouter } from 'react-router-dom'
import App from './App'
import HomePage from '@/pages/Home'
import AboutPage from '@/pages/About'
import ServicesPage from '@/pages/Services'
import BlogPage from '@/pages/Blog'
import BlogPostPage from '@/pages/BlogPost'
import ContactPage from '@/pages/Contact'
import PortfolioPage from '@/pages/Portfolio'
import NotFoundPage from '@/pages/NotFound'
import PrivacyPage from '@/pages/Privacy'
import TermsPage from '@/pages/Terms'
import PaginaWebPage from '@/pages/PaginaWeb'
import AutomatizacionPage from '@/pages/Automatizacion'
import CrmChatwootPage from '@/pages/CrmChatwoot'
import IaPymesPage from '@/pages/IaPymes'
import InfraestructuraPage from '@/pages/Infraestructura'

export const router = createBrowserRouter([
    // La landing trae su propio header/footer y su propio sistema visual:
    // se monta FUERA del layout del sitio (sin Header/Footer globales).
    {
        path: '/pagina-web',
        element: <PaginaWebPage />,
    },
    {
        path: '/automatizacion',
        element: <AutomatizacionPage />,
    },
    {
        path: '/crm-chatwoot',
        element: <CrmChatwootPage />,
    },
    {
        path: '/ia-para-pymes',
        element: <IaPymesPage />,
    },
    {
        path: '/infraestructura',
        element: <InfraestructuraPage />,
    },
    {
        path: '/',
        element: <App />,
        children: [
            { index: true, element: <HomePage /> },
            { path: 'sobre-mi', element: <AboutPage /> },
            { path: 'servicios', element: <ServicesPage /> },
            { path: 'blog', element: <BlogPage /> },
            { path: 'blog/:slug', element: <BlogPostPage /> },
            { path: 'contacto', element: <ContactPage /> },
            { path: 'proyectos', element: <PortfolioPage /> },
            { path: 'privacidad', element: <PrivacyPage /> },
            { path: 'terminos', element: <TermsPage /> },
            { path: '*', element: <NotFoundPage /> },
        ],
    },
])
