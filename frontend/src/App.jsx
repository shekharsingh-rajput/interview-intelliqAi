import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import ScrollProgress from './components/ScrollProgress';
import OrganicBlobs from './components/OrganicBlobs';
import Nav from './components/Nav';
import Hero from './components/Hero';
import Stats from './components/Stats';
import Footer from './components/Footer';
import { Auth, getDashboardUrl } from './utils/api';

// Lazy-load below-the-fold sections and on-demand modals
const Features = lazy(() => import('./components/Features'));
const Domains = lazy(() => import('./components/Domains'));
const AuthModal = lazy(() => import('./components/AuthModal'));
const InfoModal = lazy(() => import('./components/InfoModal'));

function SectionFallback() {
  return <div className="mx-auto h-64 w-full max-w-[1680px] px-4 sm:px-6 lg:px-10 xl:px-14" aria-hidden="true" />;
}

export default function App() {
  const [authModal, setAuthModal] = useState({ open: false, mode: 'signup', domain: '' });
  const [infoTopic, setInfoTopic] = useState(null);

  useEffect(() => {
    if (Auth.isLoggedIn()) {
      window.location.href = getDashboardUrl();
    }
  }, []);

  const openAuth = useCallback((mode, domain = '') => {
    setInfoTopic(null);
    setAuthModal({ open: true, mode, domain });
  }, []);

  const closeAuth = useCallback(() => {
    setAuthModal({ open: false, mode: 'signup', domain: '' });
  }, []);

  const switchAuthMode = useCallback((nextMode) => {
    setAuthModal((prev) => ({ ...prev, mode: nextMode, domain: '' }));
  }, []);

  const handleSelectDomain = useCallback(
    (domainName) => {
      openAuth('signup', domainName);
    },
    [openAuth]
  );

  return (
    <div className="relative min-h-screen bg-paper text-ink">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <ScrollProgress />
      <OrganicBlobs />
      <div className="paper-grain" aria-hidden="true" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <Nav onOpenAuth={openAuth} />

        <main id="main-content" className="flex-1">
          <Hero onOpenAuth={openAuth} />
          <Stats />

          <Suspense fallback={<SectionFallback />}>
            <Features />
          </Suspense>

          <Suspense fallback={<SectionFallback />}>
            <Domains onSelectDomain={handleSelectDomain} />
          </Suspense>
        </main>

        <Footer onOpenInfo={(topic) => setInfoTopic(topic)} />
      </div>

      {authModal.open && (
        <Suspense fallback={null}>
          <AuthModal
            mode={authModal.mode}
            initialDomain={authModal.domain}
            onClose={closeAuth}
            onSwitchMode={switchAuthMode}
          />
        </Suspense>
      )}

      {infoTopic && (
        <Suspense fallback={null}>
          <InfoModal topic={infoTopic} onClose={() => setInfoTopic(null)} />
        </Suspense>
      )}
    </div>
  );
}
