// Import commands.js using ES2015 syntax:
import './commands';

// Alternatively you can use CommonJS syntax:
// require('./commands')

// Add global Cypress type declarations
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      login(email: string, password: string): Chainable<void>;
      loginWithWallet(): Chainable<void>;
      mockApiResponse(endpoint: string, response: Record<string, unknown>): Chainable<void>;
    }
  }
}

export {};
