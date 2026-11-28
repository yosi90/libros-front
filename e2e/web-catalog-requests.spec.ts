import { expect, test } from './fixtures/test';
import { installLocalVisualSession } from './support/local-visual-session';

test('la petición de libro admite el año y envía la sinopsis separada del comentario', async ({ page }) => {
    await installLocalVisualSession(page, { webPresentation: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/catalogo/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.route('**/peticiones/catalogo/mias?*', route => route.fulfill({ status: 200, json: [] }));
    let submitted: Record<string, unknown> | null = null;
    await page.route('**/peticiones/catalogo', async route => {
        submitted = route.request().postDataJSON();
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, Id: 91, Estado: 'pendiente' }) });
    });
    await page.goto('/dashboard/catalog');
    await page.getByRole('button', { name: 'Pedir un libro' }).first().click();
    const modal = page.locator('.catalog-modal--request');
    await modal.getByRole('textbox', { name: 'Nombre' }).fill('La guardia del fin');
    await modal.getByRole('textbox', { name: /ISBN/ }).fill('9780306406157');
    await modal.getByRole('textbox', { name: 'Fecha de publicación' }).fill('2008');
    await modal.getByRole('textbox', { name: 'Sinopsis (opcional)' }).fill('La Guardia se prepara para una guerra.');
    await modal.getByRole('button', { name: 'Enviar' }).click();
    await expect.poll(() => submitted).toMatchObject({
        TipoEntidad: 'libro',
        Payload: { Nombre: 'La guardia del fin', ISBN: '9780306406157', FechaPublicacion: '2008', Sinopsis: 'La Guardia se prepara para una guerra.' }
    });
});

test('Mis peticiones muestra el nombre primero y el texto largo a ancho de lectura', async ({ page }) => {
    await installLocalVisualSession(page, { webPresentation: true });
    await page.setViewportSize({ width: 1125, height: 900 });
    await page.route('**/peticiones/catalogo/mias**', route => route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify([{
            Id: 91, TipoEntidad: 'libro', Accion: 'alta', Estado: 'pendiente', FechaCreacion: '2026-09-29T13:19:00Z',
            Payload: {
                Comentario: 'La Guardia se prepara para una guerra. '.repeat(12),
                FechaPublicacion: '2008', ISBN: '9788419260628', Nombre: 'El regreso de la guardia carmesí',
                Sinopsis: 'Una antigua oposición amenaza al Imperio. '.repeat(10)
            }
        }])
    }));
    await page.goto('/dashboard/profile?section=requests');
    const document = page.locator('.document').first();
    await expect(document).toBeVisible();
    const fields = document.locator('dl > div');
    await expect(fields.first().locator('dt')).toHaveText('Nombre');
    const synopsis = fields.filter({ has: page.locator('dt', { hasText: 'Sinopsis' }) });
    const comment = fields.filter({ has: page.locator('dt', { hasText: 'Comentario del usuario' }) });
    await expect(synopsis).toHaveClass(/document__field--wide/);
    await expect(comment).toHaveClass(/document__field--wide/);
    const documentBox = await document.boundingBox();
    const synopsisBox = await synopsis.boundingBox();
    expect(synopsisBox!.width).toBeGreaterThan(documentBox!.width * 0.8);
});

test('una petición devuelta se corrige en su formulario y se reenvía, sin crear otra', async ({ page }) => {
    await installLocalVisualSession(page, { webPresentation: true });
    await page.setViewportSize({ width: 1280, height: 900 });
    const devuelta = {
        Id: 92, TipoEntidad: 'libro', Accion: 'alta', Estado: 'devuelta', FechaCreacion: '2026-11-20T10:00:00Z',
        ComentarioResolucion: 'El ISBN no es válido.',
        Payload: { Nombre: 'La guardia del fin', ISBN: '9780306406158', FechaPublicacion: '2008', Comentario: 'El primero de la saga.' }
    };
    await page.route('**/catalogo/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.route('**/peticiones/catalogo/mias?*', route => route.fulfill({ status: 200, json: [devuelta] }));
    let created = false;
    await page.route('**/peticiones/catalogo', route => { created = true; return route.fulfill({ status: 500, json: {} }); });
    let resent: Record<string, unknown> | null = null;
    await page.route('**/peticiones/catalogo/mias/92/responder', async route => {
        resent = route.request().postDataJSON();
        await route.fulfill({ status: 200, json: { ...devuelta, Estado: 'pendiente' } });
    });

    await page.goto('/dashboard/profile?section=requests');
    // «Reenviar» contesta: apagado hasta escribir la respuesta (D2a).
    const reply = page.locator('.document__reply');
    await expect(reply.getByRole('button', { name: 'Reenviar' })).toBeDisabled();
    await reply.getByRole('textbox').fill('Es la edición en tapa dura.');
    await expect(reply.getByRole('button', { name: 'Reenviar' })).toBeEnabled();
    await page.getByRole('link', { name: 'Corregir datos' }).click();
    const modal = page.locator('.catalog-modal--request');
    // Sin título: arriba, la respuesta de moderación (D1a).
    await expect(modal.locator('.request-answer')).toContainText('El ISBN no es válido.');
    await expect(modal.locator('header h2')).toHaveCount(0);
    await expect(modal.getByRole('textbox', { name: 'Nombre' })).toHaveValue('La guardia del fin');
    await modal.getByRole('textbox', { name: /ISBN/ }).fill('9780306406157');
    await modal.getByRole('button', { name: 'Reenviar' }).click();

    await expect.poll(() => resent).toEqual({ Payload: {
        Nombre: 'La guardia del fin', ISBN: '9780306406157', FechaPublicacion: '2008', Comentario: 'El primero de la saga.'
    } });
    expect(created).toBe(false);
    await expect(modal).toBeHidden();
});
