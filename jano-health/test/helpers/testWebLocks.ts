/**
 * JANO HEALTH — TEST HARNESS WEB LOCKS MOCK
 *
 * Dedicated in-memory lock manager strictly for Node.js test environments.
 * Used exclusively by test harnesses to simulate browser Web Locks behavior.
 * NEVER exposed or installed in production code.
 */

export class TestWebLocksMock {
  private lockQueues = new Map<string, Promise<void>>();

  public async request<T>(name: string, optionsOrCallback: any, maybeCallback?: any): Promise<T> {
    const callback: () => Promise<T> = typeof optionsOrCallback === 'function' ? optionsOrCallback : maybeCallback;
    if (typeof callback !== 'function') {
      throw new Error('[TestWebLocks] Callback function is required');
    }
    const previous = this.lockQueues.get(name) || Promise.resolve();
    let releaseLock: () => void = () => {};
    const lockReleasedPromise = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    this.lockQueues.set(name, lockReleasedPromise);

    await previous;
    try {
      return await callback();
    } finally {
      releaseLock();
      if (this.lockQueues.get(name) === lockReleasedPromise) {
        this.lockQueues.delete(name);
      }
    }
  }
}

let previousLocksDescriptor: PropertyDescriptor | undefined;
let mockInstalled = false;

export function installTestWebLocksMock(): void {
  if (typeof navigator !== 'undefined') {
    if (!mockInstalled) {
      previousLocksDescriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');
    }
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      enumerable: true,
      writable: true,
      value: new TestWebLocksMock(),
    });
    mockInstalled = true;
  } else {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      enumerable: true,
      writable: true,
      value: { locks: new TestWebLocksMock() },
    });
    mockInstalled = true;
  }
}

export function removeTestWebLocksMock(): void {
  if (!mockInstalled) return;
  if (typeof navigator !== 'undefined') {
    if (previousLocksDescriptor) {
      Object.defineProperty(navigator, 'locks', previousLocksDescriptor);
    } else {
      // Shadow any Node-native Web Locks getter after the mock is removed.
      Object.defineProperty(navigator, 'locks', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: undefined,
      });
    }
  }
  mockInstalled = false;
  previousLocksDescriptor = undefined;
}
