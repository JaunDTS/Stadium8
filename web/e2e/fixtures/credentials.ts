/**
 * Mock sign-in identities for form-fill only. Playwright specs mock the sign-in
 * service, so these are never real accounts and never reach a live backend.
 */
export interface MockCredentials {
  username: string;
  password: string;
}

export const fileImporterUser: MockCredentials = {
  username: 'john.doe@example.com',
  password: 'mock-password-not-real',
};

export const approverUser: MockCredentials = {
  username: 'sarah.naidoo@example.com',
  password: 'mock-password-not-real',
};
