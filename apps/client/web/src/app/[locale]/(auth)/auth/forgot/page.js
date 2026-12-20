import { ForgotScreen } from '@/features/auth/components/screens/ForgotScreen';
import { authMetadata, authPage } from '@/features/auth/services/auth-page';

export const generateMetadata = authMetadata('forgot');

export default authPage(ForgotScreen);
