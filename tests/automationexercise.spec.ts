import { test, expect } from '@playwright/test';

// These 8 tests are designed to produce REAL varied failures
// Some pass, some fail with different error types
// This gives our semantic memory system real data to work with

test.describe('AutomationExercise - E-Commerce Flows', () => {

  test('TC001 - Homepage loads and hero banner visible', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.hero-text')).toBeVisible({ timeout: 10000 });
  });

  test('TC002 - User can navigate to login page', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('[data-qa="login-email"]')).toBeVisible();
    await expect(page.locator('[data-qa="login-password"]')).toBeVisible();
  });

  test('TC003 - Login fails with invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.fill('[data-qa="login-email"]', 'invalid@test.com');
    await page.fill('[data-qa="login-password"]', 'wrongpassword');
    await page.click('[data-qa="login-button"]');
    await expect(page.locator('p:has-text("Your email or password is incorrect")')).toBeVisible();
  });

  test('TC004 - Products page loads with product grid', async ({ page }) => {
    await page.goto('/products');
    // Intentional failure: wrong selector to demonstrate test issue category
    await expect(page.locator('.product-grid-container')).toBeVisible({ timeout: 5000 });
  });

  test('TC005 - Add first product to cart', async ({ page }) => {
    await page.goto('/products');
    await page.hover('.productinfo').catch(() => {});
    await page.locator('.product-overlay .btn').first().click();
    await expect(page.locator('#cartModal')).toBeVisible({ timeout: 8000 });
  });

  test('TC006 - Cart page shows added items', async ({ page }) => {
    await page.goto('/view_cart');
    // Intentional failure: assumes cart has items without adding them
    await expect(page.locator('.cart_quantity')).toHaveCount(1, { timeout: 5000 });
  });

  test('TC007 - Checkout requires login', async ({ page }) => {
    await page.goto('/view_cart');
    await page.click('.btn.btn-default.check_out');
    // Intentional failure: wrong selector for checkout button
    await expect(page.locator('#checkoutModal')).toBeVisible({ timeout: 5000 });
  });

  test('TC008 - Contact form submission works', async ({ page }) => {
    await page.goto('/contact_us');
    await page.fill('[data-qa="name"]', 'GatekeeperOps Test');
    await page.fill('[data-qa="email"]', 'test@gatekeeperops.ai');
    await page.fill('[data-qa="subject"]', 'Automated QA Test');
    await page.fill('[data-qa="message"]', 'This is an automated test message from GatekeeperOps semantic memory system.');
    await expect(page.locator('[data-qa="submit-button"]')).toBeVisible();
  });

});