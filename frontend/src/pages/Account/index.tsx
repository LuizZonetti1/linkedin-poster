import { LogOut } from 'lucide-react';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Loader } from '../../components/Loader';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../hooks/useAuth';
import { useLinkedInStatus } from '../../hooks/useLinkedInStatus';
import { toApiError } from '../../lib/apiError';
import { formatDate } from '../../lib/format';
import { CONNECT_RESULT_MESSAGE, expiryWarning, isConnectResult } from '../../lib/linkedinStatus';
import { authService } from '../../services/authService';
import { linkedinService } from '../../services/linkedinService';
import type { ChangePasswordInput } from '../../types/auth';
import type { ConnectResult, LinkedInStatus } from '../../types/linkedin';
import * as S from './styles';

function statusTexts(linkedin: LinkedInStatus) {
  const expiresAt = linkedin.expiresAt ? formatDate(linkedin.expiresAt) : '';
  switch (linkedin.status) {
    case 'CONNECTED':
    case 'EXPIRING_SOON':
      return { title: 'Conectado', detail: `Válido até ${expiresAt}` };
    case 'EXPIRED':
      return { title: 'Conexão expirada', detail: `Expirou em ${expiresAt}` };
    case 'NOT_CONNECTED':
      return { title: 'Não conectado', detail: 'Conecte para publicar no seu perfil.' };
  }
}

/** UC03: status da conexão e o botão que leva à autorização do LinkedIn. */
function LinkedInCard() {
  const titleId = useId();
  const { linkedin, loading, error, refresh } = useLinkedInStatus();
  const [searchParams, setSearchParams] = useSearchParams();
  const [connectResult, setConnectResult] = useState<ConnectResult | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  // A API devolve o resultado do OAuth em ?status=; mostra e tira da URL.
  useEffect(() => {
    const status = searchParams.get('status');
    if (!isConnectResult(status)) return;
    setConnectResult(status);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  async function connect() {
    setConnecting(true);
    setConnectError(null);
    try {
      window.location.assign(await linkedinService.getAuthorizationUrl());
    } catch (caught) {
      setConnectError(toApiError(caught).message);
      setConnecting(false);
    }
  }

  const texts = linkedin ? statusTexts(linkedin) : null;
  const warning = linkedin ? expiryWarning(linkedin) : null;
  const connected = linkedin !== null && linkedin.status !== 'NOT_CONNECTED';
  const result = connectResult ? CONNECT_RESULT_MESSAGE[connectResult] : null;

  return (
    <S.Card aria-labelledby={titleId}>
      <S.CardTitle id={titleId}>Conexão com o LinkedIn</S.CardTitle>

      {result && <Alert variant={result.ok ? 'success' : 'error'}>{result.message}</Alert>}

      {loading && !linkedin && <Loader label="Consultando a conexão…" />}

      {linkedin && texts && (
        <S.Status>
          <S.StatusDot $status={linkedin.status} aria-hidden="true" />
          <S.StatusText>
            <S.StatusTitle>{texts.title}</S.StatusTitle>
            <S.StatusDetail>{texts.detail}</S.StatusDetail>
          </S.StatusText>
        </S.Status>
      )}

      {!loading && !linkedin && error && (
        <Alert
          action={
            <button type="button" onClick={() => void refresh()}>
              Tentar de novo
            </button>
          }
        >
          {error}
        </Alert>
      )}

      {linkedin && warning && (
        <Alert variant={linkedin.status === 'EXPIRED' ? 'error' : 'warning'}>{warning}</Alert>
      )}

      <S.Description>
        O LinkPost só publica no seu perfil com a permissão que você dá no LinkedIn. Ela vale 60
        dias; depois é preciso reconectar.
      </S.Description>

      <Button
        variant={connected ? 'secondaryAccent' : 'primary'}
        loading={connecting}
        onClick={() => void connect()}
      >
        {connected ? 'Reconectar LinkedIn' : 'Conectar LinkedIn'}
      </Button>

      {connectError && <Alert>{connectError}</Alert>}
    </S.Card>
  );
}

type PasswordErrors = Partial<Record<keyof ChangePasswordInput, string>>;

const EMPTY_PASSWORDS: ChangePasswordInput = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

/** RN12 no front, com as mesmas mensagens da API (UC02 E2). */
function validatePasswords(values: ChangePasswordInput): PasswordErrors {
  const errors: PasswordErrors = {};
  if (!values.currentPassword) errors.currentPassword = 'Informe a senha atual.';
  if (values.newPassword.length < 8) {
    errors.newPassword = 'A nova senha deve ter pelo menos 8 caracteres.';
  } else if (values.newPassword.length > 72) {
    errors.newPassword = 'A nova senha pode ter no máximo 72 caracteres.';
  } else if (values.newPassword === values.currentPassword) {
    errors.newPassword = 'A nova senha deve ser diferente da atual.';
  }
  if (!values.confirmPassword) errors.confirmPassword = 'Confirme a nova senha.';
  else if (values.confirmPassword !== values.newPassword) {
    errors.confirmPassword = 'A confirmação não confere com a nova senha.';
  }
  return errors;
}

/** UC02: trocar a senha. */
function PasswordCard() {
  const titleId = useId();
  const [values, setValues] = useState(EMPTY_PASSWORDS);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  function update(field: keyof ChangePasswordInput, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSaved(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSaved(false);
    const found = validatePasswords(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await authService.changePassword(values);
      setValues(EMPTY_PASSWORDS);
      setSaved(true);
    } catch (caught) {
      const apiError = toApiError(caught);
      setErrors(apiError.fields);
      // Erro de campo (ex.: senha atual incorreta) já aparece no próprio campo.
      if (Object.keys(apiError.fields).length === 0) setFormError(apiError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <S.CardForm onSubmit={handleSubmit} noValidate aria-labelledby={titleId}>
      <S.CardTitle id={titleId}>Trocar senha</S.CardTitle>

      <TextField
        label="Senha atual"
        type="password"
        autoComplete="current-password"
        value={values.currentPassword}
        onChange={(event) => update('currentPassword', event.target.value)}
        error={errors.currentPassword}
        required
      />
      <TextField
        label="Nova senha"
        type="password"
        autoComplete="new-password"
        value={values.newPassword}
        onChange={(event) => update('newPassword', event.target.value)}
        error={errors.newPassword}
        hint="Mínimo de 8 caracteres, diferente da atual."
        required
      />
      <TextField
        label="Confirmar nova senha"
        type="password"
        autoComplete="new-password"
        value={values.confirmPassword}
        onChange={(event) => update('confirmPassword', event.target.value)}
        error={errors.confirmPassword}
        required
      />

      <Button type="submit" loading={saving}>
        {saving ? 'Salvando…' : 'Salvar nova senha'}
      </Button>

      {saved && <Alert variant="success">Senha alterada.</Alert>}
      {formError && <Alert>{formError}</Alert>}
    </S.CardForm>
  );
}

export function Account() {
  const { signOut } = useAuth();

  return (
    <S.Container>
      <S.Title>Conta</S.Title>

      <S.Cards>
        <LinkedInCard />
        <PasswordCard />
      </S.Cards>

      <S.MobileSignOut>
        <Button variant="secondary" fullWidth onClick={signOut}>
          <LogOut aria-hidden="true" />
          Sair
        </Button>
      </S.MobileSignOut>
    </S.Container>
  );
}
