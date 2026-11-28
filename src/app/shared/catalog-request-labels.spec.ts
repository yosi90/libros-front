import { canCorrectCatalogRequest, catalogRequestPayloadText, catalogRequestResponsePayload } from './catalog-request-labels';

describe('catalogRequestResponsePayload', () => {
    it('añade la respuesta al texto de una petición «otro», sin más claves que Texto y Titulo', () => {
        expect(catalogRequestResponsePayload({ TipoEntidad: 'otro', Payload: { Texto: ' Falta un autor ', Titulo: 'Autores' } }, 'Es Brandon Sanderson'))
            .toEqual({ Texto: 'Falta un autor\n\nEs Brandon Sanderson', Titulo: 'Autores' });
    });

    it('sin texto previo ni título, la respuesta es el texto', () => {
        expect(catalogRequestResponsePayload({ TipoEntidad: 'otro', Payload: { Comentario: 'viejo' } }, 'Nuevo')).toEqual({ Texto: 'Nuevo' });
    });

    it('en las demás, reenvía el payload con la respuesta en Comentario', () => {
        expect(catalogRequestResponsePayload({ TipoEntidad: 'libro', Payload: { ISBN: '9788466658904', Comentario: 'viejo' } }, 'Corregido'))
            .toEqual({ ISBN: '9788466658904', Comentario: 'Corregido' });
    });
});

describe('catalogRequestPayloadText', () => {
    it('devuelve el texto tal cual y vacío si falta o no es texto', () => {
        const payload = { Nombre: ' Mistborn ', Paginas: 541 };
        expect(catalogRequestPayloadText(payload, 'Nombre')).toBe(' Mistborn ');
        expect(catalogRequestPayloadText(payload, 'Paginas')).toBe('');
        expect(catalogRequestPayloadText(payload, 'ISBN')).toBe('');
        expect(catalogRequestPayloadText(null, 'Nombre')).toBe('');
    });
});

describe('canCorrectCatalogRequest', () => {
    it('solo las devueltas que no son un comentario libre', () => {
        expect(canCorrectCatalogRequest({ Estado: 'devuelta', TipoEntidad: 'libro' })).toBeTrue();
        expect(canCorrectCatalogRequest({ Estado: 'devuelta', TipoEntidad: 'saga' })).toBeTrue();
        expect(canCorrectCatalogRequest({ Estado: 'devuelta', TipoEntidad: 'otro' })).toBeFalse();
        expect(canCorrectCatalogRequest({ Estado: 'pendiente', TipoEntidad: 'libro' })).toBeFalse();
    });
});
