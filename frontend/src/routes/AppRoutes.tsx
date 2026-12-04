import { Navigate, Route, Routes } from 'react-router-dom';
import { Account } from '../pages/Account';
import { Editor } from '../pages/Editor';
import { History } from '../pages/History';
import { Login } from '../pages/Login';
import { PrivateRoute } from './PrivateRoute';
import { PublicOnlyRoute } from './PublicOnlyRoute';
import { paths } from './paths';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path={paths.login} element={<Login />} />
      </Route>

      <Route element={<PrivateRoute />}>
        <Route path={paths.editor} element={<Editor />} />
        <Route path={paths.history} element={<History />} />
        <Route path={paths.account} element={<Account />} />
      </Route>

      <Route path="*" element={<Navigate to={paths.editor} replace />} />
    </Routes>
  );
}
