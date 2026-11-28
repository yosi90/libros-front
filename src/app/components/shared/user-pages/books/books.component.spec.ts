import { BooksComponent } from './books.component';
import { of } from 'rxjs';

describe('BooksComponent reader opening', () => {
    const book = {
        Id: 11,
        Nombre: 'Ala de dragón',
        Portada: '/ala-de-dragon.jpg'
    } as any;

    function create() {
        const component = Object.create(BooksComponent.prototype) as any;
        component.loader = jasmine.createSpyObj('loader', ['activateLoader', 'deactivateLoader']);
        component.router = jasmine.createSpyObj('router', ['navigate']);
        component.fullscreenReturn = jasmine.createSpyObj('fullscreenReturn', ['rememberLibrary', 'rememberAnthology', 'consumeAnthology', 'consumeLibraryPanels']);
        component.fullscreenReturn.consumeAnthology.and.returnValue(null);
        component.presentation = { snapshot: { isMobilePresentationActive: true } };
        component.openingAnthologySectionId = null;
        component.anthologySectionContextLoadingId = null;
        return component;
    }

    it('opens the book on the next animation frame', () => {
        const component = create();
        const frame = spyOn(window, 'requestAnimationFrame').and.callFake(callback => {
            callback(0);
            return 1;
        });

        component.openBook(book);

        expect(frame).toHaveBeenCalled();
        expect(component.router.navigate).toHaveBeenCalledWith(['/book', 11]);
    });

    it('expands only universes and sagas that contain a running book', () => {
        const component = create();
        const running = { Id: 1, Estados: [{ Nombre: 'En marcha' }] } as any;
        const waiting = { Id: 2, Estados: [{ Nombre: 'En espera' }] } as any;
        component.visibleUniverses = [
            { Id: 10, Libros: [waiting], Sagas: [], Antologias: [] },
            { Id: 20, Libros: [running], Sagas: [], Antologias: [] },
            { Id: 30, Libros: [], Sagas: [{ Id: 31, Libros: [running], Antologias: [] }], Antologias: [] }
        ];

        component.expandRunningBookPanels();

        expect([...component.expandedUniverseIds]).toEqual([20, 30]);
        expect([...component.expandedSagaIds]).toEqual([31]);
    });

    it('preserves a manual collapse when the visible collection refreshes', () => {
        const component = create();
        component.visibleUniverses = [
            { Id: 20, Libros: [], Sagas: [{ Id: 21, Libros: [], Antologias: [] }], Antologias: [] },
            { Id: 30, Libros: [], Sagas: [], Antologias: [] }
        ];
        component.expandedUniverseIds = new Set([20, 30]);
        component.expandedSagaIds = new Set([21]);
        component.query = 'universo';
        component.draftQuery = '';
        component.availabilityFilter = 'all';

        component.markUniverseCollapsed(20, true);
        component.applyExpansionMode();

        expect([...component.expandedUniverseIds]).toEqual([30]);
        expect([...component.expandedSagaIds]).toEqual([21]);
    });

    it('opens an anthology selector and orders its contextual sections', () => {
        const component = create();
        const anthology = { Id: 4, Nombre: 'Arcanum ilimitado', Autores: [], Portada: '/anthology.jpg' } as any;
        component.universeStore = { getAllAnthologies: () => [anthology] };
        component.anthologyApi = { getAntology: () => of({
            ...anthology,
            Libros: [
                { Id: 32, Nombre: 'Segunda', Orden: 2, Autores: [], Estados: [], Portada: '/2.jpg' },
                { Id: 31, Nombre: 'Primera', Orden: 1, Autores: [], Estados: [], Portada: '/1.jpg' }
            ]
        }) };

        component.openAntology(4);

        expect(component.selectedAnthology.Id).toBe(4);
        expect(component.anthologySections.map((section: any) => section.Id)).toEqual([31, 32]);
        expect(component.isLoadingAnthology).toBeFalse();
    });

    it('opens a selected section with its anthology context', async () => {
        const component = create();
        const section = { Id: 31, Nombre: 'El Alma del Emperador', Portada: '/section.jpg' } as any;
        const anthology = { Id: 4, Nombre: 'Arcanum ilimitado' } as any;
        component.selectedAnthology = anthology;
        component.anthologySections = [section];
        component.bookApi = { getAnthologySection: () => of(section) };
        component.bookStore = jasmine.createSpyObj('bookStore', ['setBook']);
        let callback: FrameRequestCallback | undefined;
        spyOn(window, 'requestAnimationFrame').and.callFake(value => { callback = value; return 1; });

        component.openAnthologySection(section);
        callback?.(0);
        await Promise.resolve();
        await Promise.resolve();

        expect(component.bookStore.setBook).toHaveBeenCalledWith(section);
        expect(component.router.navigate).toHaveBeenCalledWith(['/book', 31, 'statistics'], { queryParams: { anthologyId: 4 } });
    });

    it('opens similar anthologies with the first canonical style selected', () => {
        const component = create();
        component.selectedAnthology = {
            Id: 4, Nombre: 'Arcanum ilimitado', Autores: [], Estados: [], Portada: '/anthology.jpg',
            Estilos: [{ Id: 130, Nombre: 'Fantasía' }, { Id: 144, Nombre: 'Ficción especulativa' }]
        };
        component.anthologySections = [];
        component.catalogViewState = jasmine.createSpyObj('catalogViewState', ['update', 'setScrollTop']);

        component.findSimilarAnthologies();

        expect(component.fullscreenReturn.rememberAnthology).toHaveBeenCalledOnceWith(4);
        expect(component.catalogViewState.update).toHaveBeenCalledWith(jasmine.objectContaining({
            filterType: 'antologia', selectedStyleFilter: 130, searchTerms: []
        }));
        expect(component.catalogViewState.setScrollTop).toHaveBeenCalledOnceWith(0);
        expect(component.router.navigate).toHaveBeenCalledWith(['/dashboard/catalog']);
        expect(component.selectedAnthology).toBeNull();
    });

    it('hands the selected anthology to the catalog public detail', () => {
        const component = create();
        component.selectedAnthology = { Id: 4, Nombre: 'Arcanum ilimitado', Autores: [], Estados: [], Portada: '/anthology.jpg' };
        component.anthologySections = [];
        component.catalogViewState = jasmine.createSpyObj('catalogViewState', ['setPendingDetail']);

        component.openAnthologyDetails();

        expect(component.fullscreenReturn.rememberAnthology).toHaveBeenCalledOnceWith(4, true);
        expect(component.catalogViewState.setPendingDetail).toHaveBeenCalledWith(jasmine.objectContaining({ Id: 4, Tipo: 'antologia' }));
        expect(component.router.navigate).toHaveBeenCalledWith(['/dashboard/catalog']);
    });

    for (const kind of ['book', 'antology']) {
        it(`opens ${kind} editions preserving their IDs without opening the reader`, () => {
            const component = create();
            component.catalogViewState = jasmine.createSpyObj('catalogViewState', ['setPendingDetail']);
            component.expandedUniverseIds = new Set([3]);
            component.expandedSagaIds = new Set([31]);
            const event = jasmine.createSpyObj('event', ['stopPropagation']);
            const item = { ...book, Ediciones: [{ Id: 91, ISBN: null, EnMiBiblioteca: true }] };
            component.openWorkEditions(kind, item, event);
            expect(event.stopPropagation).toHaveBeenCalled();
            // Recuerda los paneles abiertos para volver a ellos al cerrar la ficha.
            expect(component.fullscreenReturn.rememberLibrary).toHaveBeenCalledOnceWith({ universes: [3], sagas: [31] });
            expect(component.catalogViewState.setPendingDetail).toHaveBeenCalledWith(jasmine.objectContaining({
                Id: 11, Tipo: kind === 'book' ? 'libro' : 'antologia', Ediciones: item.Ediciones
            }));
            expect(component.router.navigate).toHaveBeenCalledOnceWith(['/dashboard/catalog']);
        });
    }

    it('keeps the anthology selector behind its reading editor', () => {
        const component = create();
        const anthology = { Id: 4, Nombre: 'Arcanum ilimitado', Estados: [], Autores: [] } as any;
        component.selectedAnthology = anthology;
        component.anthologySections = [{ Id: 31, Nombre: 'El Alma del Emperador' }];
        component.openCollectionModal = jasmine.createSpy('openCollectionModal');

        component.editSelectedAnthology();

        expect(component.openCollectionModal).toHaveBeenCalledWith('antology', anthology);
        expect(component.selectedAnthology).toBe(anthology);
        expect(component.anthologySections.length).toBe(1);
    });

    it('loads the private contextual state before opening the section editor', () => {
        const component = create();
        const section = { Id: 31, Nombre: 'El Alma del Emperador' } as any;
        component.selectedAnthology = { Id: 4, Nombre: 'Arcanum ilimitado' };
        component.collectionSrv = { getAnthologySectionContext: () => of({
            AntologiaId: 4, LibroId: 31,
            EstadoActual: { Id: 8, EstadoId: 1, Fecha: '2026-09-06' }, Estados: [],
            Puntuacion: 4, Resena: 'Muy buena.', FechaActualizacion: null
        }) };
        const event = jasmine.createSpyObj<Event>('event', ['stopPropagation']);

        component.requestAnthologySectionManagement(section, event);

        expect(event.stopPropagation).toHaveBeenCalled();
        expect(component.selectedAnthologySection).toEqual({ anthologyId: 4, section });
        expect(component.selectedSectionStatus).toBe(1);
        expect(component.selectedSectionRating).toBe(4);
        expect(component.selectedSectionReview).toBe('Muy buena.');
        expect(component.anthologySectionContextLoadingId).toBeNull();
    });

    it('writes section changes contextually and reconciles the anthology detail', () => {
        const component = create();
        const section = { Id: 31, Nombre: 'El Alma del Emperador', Portada: '', Estados: [] } as any;
        component.selectedAnthology = { Id: 4, Nombre: 'Arcanum ilimitado', SeccionesProgreso: [] };
        component.anthologySections = [section];
        component.selectedAnthologySection = { anthologyId: 4, section };
        component.selectedSectionStatus = 2;
        component.selectedSectionOriginalStatus = 1;
        component.selectedSectionRating = 5;
        component.selectedSectionOriginalRating = 4;
        component.selectedSectionReview = 'Excelente.';
        component.selectedSectionOriginalReview = 'Muy buena.';
        component.isSavingCollection = false;
        component.collectionSrv = jasmine.createSpyObj('collectionSrv', ['updateAnthologySectionContext']);
        component.collectionSrv.updateAnthologySectionContext.and.returnValue(of({ success: true, Seccion: {} }));
        component.anthologyApi = { getAntology: () => of({ Id: 4, Nombre: 'Arcanum ilimitado', Libros: [section] }) };
        component.snackBar = jasmine.createSpyObj('snackBar', ['openSnackBar', 'openApiError']);

        component.saveAnthologySectionState();

        expect(component.collectionSrv.updateAnthologySectionContext).toHaveBeenCalledWith(4, 31, {
            EstadoId: 2, Puntuacion: 5, Resena: 'Excelente.'
        });
        expect(component.selectedAnthologySection).toBeNull();
        expect(component.snackBar.openSnackBar).toHaveBeenCalledWith('Sección actualizada', 'successBar');
    });
});

describe('BooksComponent panel expansion', () => {
    function create() {
        const component = Object.create(BooksComponent.prototype) as any;
        component.expandedUniverseIds = new Set<number>([1]);
        component.expandedSagaIds = new Set<number>([12]);
        component.panelExpansionMode = 'running';
        component.visibleUniverses = [
            { Id: 1, Nombre: 'Sin universo', Sagas: [{ Id: 12, Libros: [] }, { Id: 13, Libros: [] }], Libros: [] },
            { Id: 2, Nombre: 'El cosmere', Sagas: [], Libros: [] }
        ];
        component.query = '';
        component.availabilityFilter = 'all';
        return component;
    }

    it('conserva los paneles cerrados y abiertos a mano en Wood al reaplicar la expansión', () => {
        const component = create();
        component.onSagaPanelClosed(12);
        component.onUniversePanelOpened(2);

        component.applyExpansionMode();

        expect(component.expandedSagaIds.has(12)).toBeFalse();
        expect(component.expandedUniverseIds.has(2)).toBeTrue();
    });

    it('no convierte en manual la apertura que viene del propio estado', () => {
        const component = create();
        component.onUniversePanelOpened(1);
        expect(component.panelExpansionMode).toBe('running');
    });

    it('al volver de la ficha que abrió («Ver ediciones») recupera los paneles abiertos y no los cierra al recalcular', () => {
        const component = create();
        component.panelExpansionMode = 'closed';
        component.expandedUniverseIds = new Set<number>();
        component.expandedSagaIds = new Set<number>();

        component.restoreLibraryPanels({ universes: [1, 99], sagas: [13] });
        component.applyExpansionMode();

        expect([...component.expandedUniverseIds]).toEqual([1]);
        expect([...component.expandedSagaIds]).toEqual([13]);
        expect(component.panelExpansionMode).toBe('manual');
    });

    it('sin regreso desde una ficha no toca los paneles (la Biblioteca entra cerrada)', () => {
        const component = create();
        component.panelExpansionMode = 'closed';
        component.expandedUniverseIds = new Set<number>();

        component.restoreLibraryPanels(null);

        expect(component.panelExpansionMode).toBe('closed');
        expect(component.expandedUniverseIds.size).toBe(0);
    });
});

describe('BooksComponent revelar una obra', () => {
    function create() {
        const component = Object.create(BooksComponent.prototype) as any;
        component.expandedUniverseIds = new Set<number>();
        component.expandedSagaIds = new Set<number>();
        component.panelExpansionMode = 'closed';
        component.pendingLibraryRevealScheduled = false;
        component.pendingScrollRestore = true;
        const tarjeta = { scrollIntoView: jasmine.createSpy('scrollIntoView') };
        component.tarjeta = tarjeta;
        component.host = { nativeElement: { querySelector: jasmine.createSpy('querySelector').and.returnValue(tarjeta) } };
        component.changeDetector = { markForCheck: jasmine.createSpy('markForCheck') };
        component.universeStore = { hasLoadedUniverses: () => true };
        let pendiente: any = null;
        component.catalogViewState = {
            queuePendingLibraryReveal: (target: any) => pendiente = target,
            consumePendingLibraryReveal: () => { const t = pendiente; pendiente = null; return t; }
        };
        component.librarySearchState = { clear: jasmine.createSpy('clear') };
        component.storeCollectionView = () => undefined;
        component.router = { navigate: jasmine.createSpy('navigate').and.resolveTo(true) };
        component.route = {};
        const universos = [
            { Id: 2, Nombre: 'El cosmere', Libros: [], Antologias: [], Sagas: [{ Id: 21, Libros: [{ Id: 5, Estados: [{ Nombre: 'Quiero leer' }] }], Antologias: [] }] },
            { Id: 3, Nombre: 'Malaz', Libros: [{ Id: 9, Estados: [{ Nombre: 'En marcha' }] }], Antologias: [], Sagas: [] }
        ];
        component.getBaseUniversesToShow = () => universos;
        component.visibleUniverses = universos;
        component.query = '';
        component.draftQuery = '';
        component.availabilityFilter = 'all';
        spyOn(window, 'requestAnimationFrame').and.callFake((callback: FrameRequestCallback) => { callback(0); return 1; });
        return component;
    }

    it('abre el universo y la saga de la obra y no los cierra al recalcular la colección', () => {
        const component = create();
        component.catalogViewState.queuePendingLibraryReveal({ type: 'book', id: 5 });

        expect(component.revealPendingLibraryItem()).toBeTrue();
        component.applyExpansionMode();

        expect([...component.expandedUniverseIds]).toEqual([2]);
        expect([...component.expandedSagaIds]).toEqual([21]);
        // La orden puede llegar fuera de la zona de Angular: la vista se marca para repintarse.
        expect(component.changeDetector.markForCheck).toHaveBeenCalled();
        expect(component.host.nativeElement.querySelector).toHaveBeenCalledWith('[data-library-item="book-5"]');
        expect(component.tarjeta.scrollIntoView).toHaveBeenCalled();
    });

    it('espera a tener la colección para saber dónde está la obra', () => {
        const component = create();
        component.universeStore = { hasLoadedUniverses: () => false };
        component.catalogViewState.queuePendingLibraryReveal({ type: 'book', id: 5 });

        expect(component.revealPendingLibraryItem()).toBeFalse();
        expect(component.catalogViewState.consumePendingLibraryReveal()).toEqual({ type: 'book', id: 5 });
    });

    it('abre la biblioteca por la obra de ?libro= y quita el parámetro', () => {
        const component = create();

        component.revealFromRoute({ libro: '5' });

        expect(component.router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: { libro: null, antologia: null }, replaceUrl: true }));
        expect(component.expandedSagaIds.has(21)).toBeTrue();
    });

    it('al entrar ya no abre los universos con libros en marcha', () => {
        const component = create();
        component.applyExpansionMode();
        expect(component.expandedUniverseIds.size).toBe(0);
    });
});
