// Custom Cypress commands

// @ts-expect-error - Cypress type augmentation
Cypress.Commands.add('login', (email: string, password: string) => {
  // @ts-expect-error - Cypress type augmentation
  cy.intercept('POST', '**/api/auth/login', {
    statusCode: 200,
    body: {
      success: true,
      user: { id: '1', email, name: 'Test User' },
      token: 'mock_token'
    }
  }).as('loginRequest');

  // @ts-expect-error - Cypress type augmentation
  cy.get('#email').type(email);
  // @ts-expect-error - Cypress type augmentation
  cy.get('#password').type(password);
  // @ts-expect-error - Cypress type augmentation
  cy.get('button[type="submit"]').click();

  // @ts-expect-error - Cypress type augmentation
  cy.wait('@loginRequest');
  // @ts-expect-error - Cypress type augmentation
  cy.url().should('include', '/dashboard');
});

// @ts-expect-error - Cypress type augmentation
Cypress.Commands.add('loginWithWallet', () => {
  // @ts-expect-error - Cypress type augmentation
  cy.window().then((win: Window & { stellar?: unknown }) => {
    (win as Record<string, unknown>).stellar = {
      getPublicKey: () => Promise.resolve('GD1234567890abcdef'),
      signTransaction: () => Promise.resolve('signed_transaction'),
    };
  });

  // @ts-expect-error - Cypress type augmentation
  cy.intercept('POST', '**/api/auth/wallet', {
    statusCode: 200,
    body: {
      success: true,
      user: { id: '1', email: 'wallet@example.com', name: 'Wallet User' },
      token: 'mock_wallet_token'
    }
  }).as('walletRequest');

  // @ts-expect-error - Cypress type augmentation
  cy.get('button').contains('Connect Wallet').click();
  // @ts-expect-error - Cypress type augmentation
  cy.wait('@walletRequest');
  // @ts-expect-error - Cypress type augmentation
  cy.url().should('include', '/dashboard');
});

// @ts-expect-error - Cypress type augmentation
Cypress.Commands.add('mockApiResponse', (endpoint: string, response: Record<string, unknown>) => {
  // @ts-expect-error - Cypress type augmentation
  cy.intercept(endpoint, response).as(`mock-${endpoint}`);
});

// Global beforeEach to set up common mocks
// @ts-expect-error - Cypress type augmentation
beforeEach(() => {
  // Set up localStorage for authenticated state
  // @ts-expect-error - Cypress type augmentation
  cy.window().then((win: Window) => {
    win.localStorage.setItem('authToken', 'mock_token');
    win.localStorage.setItem('user', JSON.stringify({
      id: '1',
      email: 'test@example.com',
      name: 'Test User'
    }));
  });
});
