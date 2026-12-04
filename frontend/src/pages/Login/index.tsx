import { type FormEvent, useState } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Logo } from '../../components/Logo';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../hooks/useAuth';
import { toApiError } from '../../lib/apiError';
import * as S from './styles';

type Fields = { email?: string; password?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** UC01 E2: campo vazio ou e-mail mal formatado não chega a ir para a API. */
function validate(email: string, password: string): Fields {
  const errors: Fields = {};
  if (!email.trim()) errors.email = 'Informe o e-mail.';
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Informe um e-mail válido.';
  if (!password) errors.password = 'Informe a senha.';
  return errors;
}

/** UC01: entrar com e-mail e senha. Ao entrar, o PublicOnlyRoute leva ao Editor. */
export function Login() {
  const { signIn, notice, clearNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Fields>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate(email, password);
    setFieldErrors(errors);
    setError(null);
    if (errors.email || errors.password) return;

    clearNotice();
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (caught) {
      const apiError = toApiError(caught);
      setFieldErrors(apiError.fields);
      // UC01 E1: "E-mail ou senha incorretos", sem dizer qual
      setError(apiError.message);
      setSubmitting(false);
    }
  }

  return (
    <S.Container>
      <S.Content>
        <Logo />

        <S.Heading>
          <S.Title>Bem-vindo de volta</S.Title>
          <S.Subtitle>Entre para escrever e publicar no LinkedIn.</S.Subtitle>
        </S.Heading>

        <S.Form onSubmit={handleSubmit} noValidate aria-label="Entrar">
          {notice && <Alert variant="warning">{notice}</Alert>}

          <TextField
            label="E-mail"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={fieldErrors.email}
            required
          />
          <TextField
            label="Senha"
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
            required
          />

          <Button type="submit" loading={submitting}>
            {submitting ? 'Entrando…' : 'Entrar'}
          </Button>

          {error && <Alert>{error}</Alert>}
        </S.Form>
      </S.Content>
    </S.Container>
  );
}
