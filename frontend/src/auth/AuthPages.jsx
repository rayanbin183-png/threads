import { ForgotPasswordPage } from './ForgotPasswordPage.jsx';
import { LoginPage } from './LoginPage.jsx';
import { RegisterPage } from './RegisterPage.jsx';
import { VerificationPage } from './VerificationPage.jsx';

export function AuthPages(props) {
  if (props.page === 'login') return <LoginPage {...props} />;
  if (props.page === 'register') return <RegisterPage {...props} />;
  if (props.page === 'forgot') return <ForgotPasswordPage {...props} />;
  return <VerificationPage mode={props.page} {...props} />;
}
