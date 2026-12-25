import { Link } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';

const NotFound = () => {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background text-center">
      <h1 className="mb-4 text-4xl font-bold">404</h1>
      <p className="mb-4 text-xl text-muted-foreground">{t('notFound')}</p>
      <Link to="/" className="text-primary underline">
        {t('goHome')}
      </Link>
    </div>
  );
};

export default NotFound;
