export type User = {
  id: string;
  email: string;
};

export type LoginResponse = {
  token: string;
  user: User;
};

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};
