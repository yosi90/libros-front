import { WebLibraryViewComponent } from '../../../web/user/web-library-view/web-library-view.component';
import { Component, ElementRef, HostListener, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { distinctUntilChanged, filter, finalize, forkJoin, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { NgxDropzoneModule } from 'ngx-dropzone';
import { CommonModule } from '@angular/common';
import { MatIcon } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { SnackbarModule } from '../../../../modules/snackbar.module';
import { environment } from '../../../../../environment/environment';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatButtonModule } from '@angular/material/button';
import { BookSimple } from '../../../../interfaces/book';
import { LoaderEmmitterService } from '../../../../services/emmitters/loader.service';
import { Universe } from '../../../../interfaces/universe';
import { UniverseStoreService } from '../../../../services/stores/universe-store.service';
import { Author } from '../../../../interfaces/author';
import { Saga } from '../../../../interfaces/saga';
import { BookStoreService } from '../../../../services/stores/book-store.service';
import { BookService } from '../../../../services/entities/book.service';
import {
    applyLibrarySearch,
    getLatestLibraryStatus,
    isPurchasedLibraryStatus,
    LibraryAvailabilityFilter,
    libraryTextScopeOptions,
    LibraryTextFilterChip,
    LibraryTextFilterScope,
    parseLibraryTextFilters,
    SearchableLibraryItem,
} from '../../../../shared/library-search';
import { AnthologySection, AnthologySectionCollectionWrite, Antology } from '../../../../interfaces/antology';
import { LibrarySearchStateService } from '../../../../shared/library-search-state.service';
import { CatalogViewStateService, LibraryRevealTarget } from '../../../../shared/catalog-view-state.service';
import { CatalogItem } from '../../../../interfaces/catalog';
import { CollectionService } from '../../../../services/entities/collection.service';
import {
    getLatestStatus,
    getLatestStatusId,
    getLatestStatusName,
    getStatusClass,
    getStatusIcon,
    readingStatusOptions
} from '../../../../shared/reading-status';
import { ReadingStatusId } from '../../../../interfaces/read-status';
import { CollectionStateModalComponent } from '../../common/collection-state-modal/collection-state-modal.component';
import { CoverCachePipe } from '../../../../shared/cover-cache.pipe';
import { OwnFunTitlePipe } from '../../../../shared/own-fun-title.pipe';
import { PlatformSessionService } from '../../../../services/auth/platform-session.service';
import { AdaptiveLayoutService } from '../../../../services/ui/adaptive-layout.service';
import { PresentationModeService } from '../../../../services/ui/presentation-mode.service';
import { MobileLibraryViewComponent } from '../../../mobile/user/mobile-library-view/mobile-library-view.component';
import { AntologyService } from '../../../../services/entities/antology.service';
import { getProductStateMessage } from '../../../../shared/api-error-message';
import { LibraryPanels, MobileFullscreenReturnService } from '../../../../services/navigation/mobile-fullscreen-return.service';
import { anthologySectionPageLabel, anthologySectionProgress } from '../../../../shared/library-view-helpers';
import { sagaChainCaption } from '../../../../shared/saga-chain';
import { collectionStateRequests } from '../../../../shared/collection-state';

interface SearchableLibraryTreeItem extends SearchableLibraryItem {
    locationKey: string;
}

type CollectionView = 'universes' | 'statuses';
type CollectionCardItem = { kind: 'book' | 'antology'; item: BookSimple | Antology };

interface StatusCollectionGroup {
    id: ReadingStatusId;
    label: string;
    icon: string;
    items: CollectionCardItem[];
}

@Component({
    standalone: true,
    selector:  'app-books',
    imports: [NgxDropzoneModule, CommonModule, FormsModule, MatIcon, RouterLink, SnackbarModule, MatExpansionModule, MatButtonModule, CollectionStateModalComponent, CoverCachePipe, OwnFunTitlePipe, MobileLibraryViewComponent, WebLibraryViewComponent],
    templateUrl: './books.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './books.component.sass'
})
export class BooksComponent implements OnInit {
    hasMultipleOwnedEditions(item: BookSimple | Antology): boolean {
        return (item.Ediciones ?? []).filter(edition => edition.EnMiBiblioteca).length > 1;
    }
    imgUrl = environment.getImgUrl;
    universes: Universe[] = [];
    visibleUniverses: Universe[] = [];
    isLoadingUniverses = false;
    query = '';
    draftQuery = '';
    availabilityFilter: LibraryAvailabilityFilter = 'all';
    collectionView: CollectionView = 'universes';
    activeStatusId: ReadingStatusId | null = null;
    isSearchSuggestionOpen = false;
    filtersOpen = false;
    readonly textScopeOptions = libraryTextScopeOptions;
    readonly availabilityOptions: { value: LibraryAvailabilityFilter, label: string }[] = [
        { value: 'all', label: 'Todos' },
        { value: 'purchased', label: 'Comprados' },
        { value: 'unpurchased', label: 'Por comprar' }
    ];
    readonly statusOptions = readingStatusOptions;
    readonly chainCaption = sagaChainCaption;
    readonly ratingOptions = [1, 2, 3, 4, 5];
    readonly ratingStars = [1, 2, 3, 4, 5];
    selectedCollectionItem: { kind: 'book' | 'antology', item: BookSimple | Antology } | null = null;
    selectedCollectionStatus: ReadingStatusId | null = null;
    selectedCollectionOriginalStatus: ReadingStatusId | null = null;
    selectedCollectionRating: number | null = null;
    selectedCollectionOriginalRating: number | null = null;
    selectedCollectionReview = '';
    private selectedCollectionOriginalReview = '';
    excludeCollectionActivity = false;
    isSavingCollection = false;
    selectedAnthology: Antology | null = null;
    anthologySections: AnthologySection[] = [];
    isLoadingAnthology = false;
    anthologyLoadFailed = false;
    openingAnthologySectionId: number | null = null;
    anthologySectionContextLoadingId: number | null = null;
    selectedAnthologySection: { anthologyId: number; section: AnthologySection } | null = null;
    selectedSectionStatus: ReadingStatusId | null = null;
    private selectedSectionOriginalStatus: ReadingStatusId | null = null;
    selectedSectionRating: number | null = null;
    private selectedSectionOriginalRating: number | null = null;
    selectedSectionReview = '';
    private selectedSectionOriginalReview = '';
    expandedUniverseIds = new Set<number>();
    expandedSagaIds = new Set<number>();
    // Cerrados al entrar: «Continúa leyendo» ya lleva a los libros en marcha. Abrirlos es el botón de la herramienta.
    private panelExpansionMode: 'running' | 'all' | 'closed' | 'manual' = 'closed';
    private readonly bookLightingCache = new Map<string, Record<string, string>>();
    private controlsUniverseLoader = false;
    private pendingScrollRestore = true;
    private pendingLibraryRevealScheduled = false;
    private pendingAnthologyRestoreId: number | null = null;
    private readonly bookLightingPresets: Record<string, string>[] = [
        {
            '--book-glow-x': '12%',
            '--book-glow-y': '-18%',
            '--book-glow-size': '64%',
            '--book-glow-color': 'rgba(255, 213, 134, .18)',
            '--book-shade-x': '96%',
            '--book-shade-y': '88%',
            '--book-shade-color': 'rgba(93, 42, 24, .18)',
            '--book-wash-angle': '120deg',
            '--book-wash-start': 'rgba(80, 47, 25, .38)',
            '--book-wash-end': 'rgba(31, 22, 16, .2)'
        },
        {
            '--book-glow-x': '88%',
            '--book-glow-y': '-8%',
            '--book-glow-size': '70%',
            '--book-glow-color': 'rgba(224, 169, 95, .16)',
            '--book-shade-x': '8%',
            '--book-shade-y': '92%',
            '--book-shade-color': 'rgba(28, 43, 31, .2)',
            '--book-wash-angle': '220deg',
            '--book-wash-start': 'rgba(39, 61, 38, .28)',
            '--book-wash-end': 'rgba(39, 25, 17, .18)'
        },
        {
            '--book-glow-x': '50%',
            '--book-glow-y': '112%',
            '--book-glow-size': '76%',
            '--book-glow-color': 'rgba(200, 154, 84, .15)',
            '--book-shade-x': '100%',
            '--book-shade-y': '12%',
            '--book-shade-color': 'rgba(35, 50, 58, .2)',
            '--book-wash-angle': '180deg',
            '--book-wash-start': 'rgba(34, 48, 53, .3)',
            '--book-wash-end': 'rgba(58, 36, 22, .16)'
        },
        {
            '--book-glow-x': '-10%',
            '--book-glow-y': '56%',
            '--book-glow-size': '74%',
            '--book-glow-color': 'rgba(242, 221, 181, .13)',
            '--book-shade-x': '84%',
            '--book-shade-y': '12%',
            '--book-shade-color': 'rgba(72, 32, 37, .2)',
            '--book-wash-angle': '90deg',
            '--book-wash-start': 'rgba(84, 39, 37, .28)',
            '--book-wash-end': 'rgba(31, 23, 18, .2)'
        },
        {
            '--book-glow-x': '104%',
            '--book-glow-y': '78%',
            '--book-glow-size': '72%',
            '--book-glow-color': 'rgba(226, 184, 112, .15)',
            '--book-shade-x': '18%',
            '--book-shade-y': '-8%',
            '--book-shade-color': 'rgba(49, 58, 30, .18)',
            '--book-wash-angle': '300deg',
            '--book-wash-start': 'rgba(73, 68, 35, .26)',
            '--book-wash-end': 'rgba(45, 28, 18, .2)'
        },
        {
            '--book-glow-x': '36%',
            '--book-glow-y': '-4%',
            '--book-glow-size': '62%',
            '--book-glow-color': 'rgba(255, 238, 190, .14)',
            '--book-shade-x': '78%',
            '--book-shade-y': '106%',
            '--book-shade-color': 'rgba(44, 34, 62, .18)',
            '--book-wash-angle': '145deg',
            '--book-wash-start': 'rgba(58, 42, 72, .24)',
            '--book-wash-end': 'rgba(54, 34, 19, .2)'
        }
    ];

    constructor(
        private universeStore: UniverseStoreService,
        private router: Router, 
        private snackBar: SnackbarModule, 
        private route: ActivatedRoute, 
        private loader: LoaderEmmitterService,
        private librarySearchState: LibrarySearchStateService,
        private catalogViewState: CatalogViewStateService,
        private collectionSrv: CollectionService,
        private session: PlatformSessionService,
        private host: ElementRef<HTMLElement>,
        private changeDetector: ChangeDetectorRef,
        private adaptiveLayout: AdaptiveLayoutService,
        private presentation: PresentationModeService,
        private anthologyApi: AntologyService,
        private bookApi: BookService,
        private bookStore: BookStoreService,
        private fullscreenReturn: MobileFullscreenReturnService,
    ) {
        this.collectionView = this.readStoredCollectionView();
        // La vista es de cada cuenta (por entorno y cuenta): se vuelve a leer cuando Libros ya sabe quién es la persona.
        this.session.userIsLogged$.pipe(filter(logged => logged), takeUntilDestroyed())
            .subscribe(() => this.collectionView = this.readStoredCollectionView());
        this.isLoadingUniverses = !this.universeStore.hasLoadedUniverses();
        if (this.isLoadingUniverses) {
            this.controlsUniverseLoader = true;
            loader.activateLoader();
        }

        this.universeStore.universes$.subscribe(unis => {
            this.universes = unis;
            this.refreshVisibleUniverses();
            if (this.universeStore.hasLoadedUniverses()) {
                this.isLoadingUniverses = false;
                if (!this.revealPendingLibraryItem())
                    this.restoreScrollPosition();
                if (this.controlsUniverseLoader) {
                    this.controlsUniverseLoader = false;
                    this.loader.deactivateLoader();
                }
                this.restorePendingAnthology();
            }
        });
        // La posición de scroll también vive en este estado: solo la búsqueda y la
        // disponibilidad deben refiltrar, o cada scroll reaplicaría la expansión automática.
        this.librarySearchState.state$.pipe(
            distinctUntilChanged((previous, current) =>
                previous.query === current.query && previous.availabilityFilter === current.availabilityFilter)
        ).subscribe(state => {
            this.query = state.query;
            this.availabilityFilter = state.availabilityFilter;
            this.refreshVisibleUniverses();
        });
        // La ruta de Biblioteca se conserva en Android. Cuando se vuelve desde
        // Catálogo no hay una nueva construcción ni otra emisión de universos,
        // por lo que la orden debe despertar también la instancia reutilizada.
        this.catalogViewState.libraryRevealRequested$.subscribe(() => this.revealPendingLibraryItem());
    }

    ngOnInit(): void {
        this.restoreLibraryPanels(this.fullscreenReturn.consumeLibraryPanels());
        this.pendingAnthologyRestoreId = this.fullscreenReturn.consumeAnthology();
        this.restorePendingAnthology();
        if (!this.isLoadingUniverses)
            this.loader.deactivateLoader();
        this.route.queryParams.subscribe(params => {
            this.revealFromRoute(params);
            const authorAdded = params['authorAdded'];
            if (authorAdded && authorAdded === 'true')
                this.snackBar.openSnackBar('Autor añadido', 'successBar');
            const authorUpdated = params['authorUpdated'];
            if (authorUpdated && authorUpdated === 'true')
                this.snackBar.openSnackBar('Autor actualizado', 'successBar');
            const universeAdded = params['universeAdded'];
            if (universeAdded && universeAdded === 'true')
                this.snackBar.openSnackBar('Universo añadido', 'successBar');
            const universeUpdated = params['universeUpdated'];
            if (universeUpdated && universeUpdated === 'true')
                this.snackBar.openSnackBar('Universo actualizado', 'successBar');
            const sagaAdded = params['sagaAdded'];
            if (sagaAdded && sagaAdded === 'true')
                this.snackBar.openSnackBar('Saga añadida', 'successBar');
            const sagaUpdated = params['sagaUpdated'];
            if (sagaUpdated && sagaUpdated === 'true')
                this.snackBar.openSnackBar('Saga actualizada', 'successBar');
            const antologyAdded = params['antologyAdded'];
            if (antologyAdded && antologyAdded === 'true')
                this.snackBar.openSnackBar('Antología añadida', 'successBar');
            const antologyUpdated = params['antologyUpdated'];
            if (antologyUpdated && antologyUpdated === 'true')
                this.snackBar.openSnackBar('Antología actualizada', 'successBar');
            const bookAdded = params['bookAdded'];
            if (bookAdded && bookAdded === 'true')
                this.snackBar.openSnackBar('Libro añadido', 'successBar');
            const bookUpdated = params['bookUpdated'];
            if (bookUpdated && bookUpdated === 'true')
                this.snackBar.openSnackBar('Libro actualizado', 'successBar');
        });
    }

    handleCoverImageError(event: any) {
        event.target.src = 'assets/media/img/error.png';
    }

    // Secciones de antología en el panel Wood (Web y Mobile tienen el suyo).
    readonly sectionPageLabel = anthologySectionPageLabel;
    readonly sectionProgress = anthologySectionProgress;

    openAnthologySectionFromPanel(section: AnthologySection): void {
        if (this.openingAnthologySectionId === null)
            this.openAnthologySection(section);
    }

    openAntology(antologyId: number): void {
        const anthology = this.universeStore.getAllAnthologies().find(item => item.Id === antologyId);
        if (!anthology) {
            this.snackBar.openSnackBar('La antología ya no está disponible en tu biblioteca.', 'errorBar');
            return;
        }

        this.selectedAnthology = anthology;
        this.anthologySections = this.sortAnthologySections(
            anthology.Secciones ?? anthology.Libros ?? this.progressSectionsAsBooks(anthology)
        );
        this.loadSelectedAnthology();
    } 

    closeAnthology(): void {
        if (this.openingAnthologySectionId !== null)
            return;
        this.selectedAnthology = null;
        this.anthologySections = [];
        this.isLoadingAnthology = false;
        this.anthologyLoadFailed = false;
    }

    retryAnthology(): void {
        if (this.selectedAnthology && !this.isLoadingAnthology)
            this.loadSelectedAnthology();
    }

    openAnthologySection(section: AnthologySection): void {
        const anthology = this.selectedAnthology;
        if (!anthology || this.openingAnthologySectionId !== null)
            return;

        this.openingAnthologySectionId = section.Id;
        this.loader.activateLoader('book');
        requestAnimationFrame(() => this.bookApi.getAnthologySection(section.Id).pipe(
            finalize(() => {
                this.openingAnthologySectionId = null;
                this.loader.deactivateLoader();
            })
        ).subscribe({
            next: book => {
                this.bookStore.setBook(book);
                this.clearAnthologySelection();
                void this.router.navigate(['/book', book.Id, 'statistics'], { queryParams: { anthologyId: anthology.Id } });
            },
            error: error => this.snackBar.openSnackBar(
                getProductStateMessage(error, 'No se ha podido abrir esta sección.'),
                'errorBar'
            )
        }));
    }

    openAnthologyDetails(): void {
        const anthology = this.selectedAnthology;
        if (!anthology) return;
        this.fullscreenReturn.rememberAnthology(anthology.Id, true);
        this.catalogViewState.setPendingDetail(this.anthologyCatalogItem(anthology));
        this.clearAnthologySelection();
        void this.router.navigate(['/dashboard/catalog']);
    }

    openWorkEditions(kind: 'book' | 'antology', item: BookSimple | Antology, event: Event): void {
        event.stopPropagation();
        this.fullscreenReturn.rememberLibrary({ universes: [...this.expandedUniverseIds], sagas: [...this.expandedSagaIds] });
        this.catalogViewState.setPendingDetail({
            ...item,
            Tipo: kind === 'book' ? 'libro' : 'antologia',
            Portada: item.Portada ?? '',
            Estados: item.Estados ?? [],
            Autores: item.Autores ?? []
        } as CatalogItem);
        void this.router.navigate(['/dashboard/catalog']);
    }

    editSelectedAnthology(): void {
        const anthology = this.selectedAnthology;
        if (!anthology) return;
        this.openCollectionModal('antology', anthology);
    }

    findSimilarAnthologies(): void {
        const anthology = this.selectedAnthology;
        if (!anthology) return;
        this.fullscreenReturn.rememberAnthology(anthology.Id);
        this.catalogViewState.update({
            filterType: 'antologia',
            searchTerms: [],
            selectedStatusFilter: '',
            selectedRatingFilter: '',
            selectedLanguageFilter: '',
            selectedStyleFilter: anthology.Estilos?.[0]?.Id ?? '',
            selectedNewFilter: ''
        });
        this.catalogViewState.setScrollTop(0);
        this.clearAnthologySelection();
        void this.router.navigate(['/dashboard/catalog']);
    }

    requestAnthologySectionManagement(section: AnthologySection, event: Event): void {
        event.stopPropagation();
        const anthology = this.selectedAnthology;
        if (!anthology || this.anthologySectionContextLoadingId !== null)
            return;

        this.anthologySectionContextLoadingId = section.Id;
        this.collectionSrv.getAnthologySectionContext(anthology.Id, section.Id).pipe(
            finalize(() => this.anthologySectionContextLoadingId = null)
        ).subscribe({
            next: context => {
                this.selectedAnthologySection = { anthologyId: anthology.Id, section };
                this.selectedSectionStatus = context.EstadoActual?.EstadoId ?? getLatestStatusId(context.Estados);
                this.selectedSectionOriginalStatus = this.selectedSectionStatus;
                this.selectedSectionRating = context.Puntuacion;
                this.selectedSectionOriginalRating = context.Puntuacion;
                this.selectedSectionReview = context.Resena ?? '';
                this.selectedSectionOriginalReview = this.selectedSectionReview;
            },
            error: error => this.snackBar.openSnackBar(
                getProductStateMessage(error, 'No se ha podido cargar el estado de esta sección.'),
                'errorBar'
            )
        });
    }

    closeAnthologySectionEditor(): void {
        if (this.isSavingCollection) return;
        this.selectedAnthologySection = null;
        this.selectedSectionStatus = null;
        this.selectedSectionOriginalStatus = null;
        this.selectedSectionRating = null;
        this.selectedSectionOriginalRating = null;
        this.selectedSectionReview = '';
        this.selectedSectionOriginalReview = '';
    }

    setSectionRating(rating: number | null): void {
        this.selectedSectionRating = rating;
        if (rating === null)
            this.selectedSectionReview = '';
    }

    saveAnthologySectionState(): void {
        const selection = this.selectedAnthologySection;
        if (!selection || this.isSavingCollection) return;

        const payload: AnthologySectionCollectionWrite = {};
        if (this.selectedSectionStatus !== null && this.selectedSectionStatus !== this.selectedSectionOriginalStatus)
            payload.EstadoId = this.selectedSectionStatus;
        if (this.selectedSectionRating !== this.selectedSectionOriginalRating)
            payload.Puntuacion = this.selectedSectionRating;
        if (this.selectedSectionReview.trim() !== this.selectedSectionOriginalReview.trim())
            payload.Resena = this.selectedSectionReview.trim() || null;
        if (this.selectedSectionRating === null && this.selectedSectionOriginalRating !== null)
            payload.Resena = null;

        if (!Object.keys(payload).length) {
            this.closeAnthologySectionEditor();
            return;
        }

        this.isSavingCollection = true;
        this.collectionSrv.updateAnthologySectionContext(selection.anthologyId, selection.section.Id, payload).pipe(
            switchMap(() => this.anthologyApi.getAntology(selection.anthologyId)),
            finalize(() => this.isSavingCollection = false)
        ).subscribe({
            next: detail => {
                this.isSavingCollection = false;
                this.applySelectedAnthologyDetail(detail, selection.anthologyId);
                this.closeAnthologySectionEditor();
                this.snackBar.openSnackBar('Sección actualizada', 'successBar');
            },
            error: error => this.snackBar.openSnackBar(
                getProductStateMessage(error, 'No se ha podido actualizar esta sección.'),
                'errorBar'
            )
        });
    }

    get anthologySectionModalTitle(): string {
        return this.selectedAnthologySection
            ? `Actualizando ${this.selectedAnthologySection.section.Nombre}`
            : 'Actualizando sección';
    }

    private anthologyCatalogItem(anthology: Antology): CatalogItem {
        return {
            ...anthology,
            Tipo: 'antologia',
            Portada: anthology.Portada ?? '',
            Estados: anthology.Estados ?? [],
            Autores: anthology.Autores ?? []
        } as CatalogItem;
    }

    private loadSelectedAnthology(): void {
        const anthologyId = this.selectedAnthology?.Id;
        if (!anthologyId)
            return;

        this.isLoadingAnthology = true;
        this.anthologyLoadFailed = false;
        this.anthologyApi.getAntology(anthologyId).pipe(
            finalize(() => {
                if (this.selectedAnthology?.Id === anthologyId)
                    this.isLoadingAnthology = false;
            })
        ).subscribe({
            next: detail => {
                this.applySelectedAnthologyDetail(detail, anthologyId);
            },
            error: () => this.anthologyLoadFailed = true
        });
    }

    private applySelectedAnthologyDetail(detail: Antology, anthologyId: number): void {
        if (this.selectedAnthology?.Id !== anthologyId)
            return;
        const progress = new Map((this.selectedAnthology.SeccionesProgreso ?? []).map(section => [Number(section.LibroId), section]));
        const sections = detail.Secciones ?? detail.Libros ?? [];
        this.selectedAnthology = { ...this.selectedAnthology, ...detail };
        this.anthologySections = this.sortAnthologySections(sections.map(section => ({
            ...section,
            ...(progress.get(Number(section.Id)) ?? {}),
            Id: Number(section.Id),
            Nombre: section.Nombre,
            Portada: section.Portada || progress.get(Number(section.Id))?.Portada || ''
        })));
    }

    private sortAnthologySections(sections: AnthologySection[]): AnthologySection[] {
        return [...sections].sort((current, next) =>
            Number(current.Orden ?? Number.MAX_SAFE_INTEGER) - Number(next.Orden ?? Number.MAX_SAFE_INTEGER)
            || current.Nombre.localeCompare(next.Nombre, 'es', { sensitivity: 'base' })
        );
    }

    private progressSectionsAsBooks(anthology: Antology): AnthologySection[] {
        return (anthology.SeccionesProgreso ?? []).map((section, index) => ({
            Id: section.LibroId,
            Nombre: section.Nombre,
            Portada: section.Portada ?? '',
            Orden: index + 1,
            Autores: anthology.Autores,
            Estados: [],
            PorcentajeCompletado: section.PorcentajeCompletado,
            Paginas: section.PaginaInicio && section.PaginaFinal
                ? section.PaginaFinal - section.PaginaInicio + 1
                : null,
            PaginaInicio: section.PaginaInicio,
            PaginaFinal: section.PaginaFinal
        }));
    }

    private clearAnthologySelection(): void {
        this.selectedAnthology = null;
        this.anthologySections = [];
        this.anthologyLoadFailed = false;
    }

    private restorePendingAnthology(): void {
        const anthologyId = this.pendingAnthologyRestoreId;
        if (!anthologyId || !this.isMobilePresentation)
            return;
        if (!this.universeStore.hasLoadedUniverses())
            return;
        this.pendingAnthologyRestoreId = null;
        this.openAntology(anthologyId);
    }

    editAntology(antologyId: number, event: MouseEvent): void {
        event.stopPropagation();
        const antology = this.universeStore.getAllAnthologies().find(item => item.Id === antologyId);
        if (antology)
            this.openCollectionModal('antology', antology);
    }

    openBook(book: BookSimple): void {
        this.loader.activateLoader('book');
        requestAnimationFrame(() => void this.router.navigate(['/book', book.Id]));
    }

    editBook(bookId: number, event: MouseEvent): void {
        event.stopPropagation();
        const book = this.universeStore.getAllBooks().find(item => item.Id === bookId);
        if (book)
            this.openCollectionModal('book', book);
    }

    openCollectionModal(kind: 'book' | 'antology', item: BookSimple | Antology): void {
        this.selectedCollectionItem = { kind, item };
        this.selectedCollectionStatus = getLatestStatus(item.Estados)?.EstadoId ?? null;
        this.selectedCollectionOriginalStatus = this.selectedCollectionStatus;
        this.selectedCollectionRating = item.Puntuacion ?? null;
        this.selectedCollectionOriginalRating = this.selectedCollectionRating;
        this.selectedCollectionReview = item.Resena ?? '';
        this.selectedCollectionOriginalReview = this.selectedCollectionReview;
        this.excludeCollectionActivity = false;
    }

    closeCollectionModal(): void {
        this.selectedCollectionItem = null;
        this.selectedCollectionStatus = null;
        this.selectedCollectionOriginalStatus = null;
        this.selectedCollectionRating = null;
        this.selectedCollectionOriginalRating = null;
        this.selectedCollectionReview = '';
        this.selectedCollectionOriginalReview = '';
        this.excludeCollectionActivity = false;
    }

    saveCollectionState(): void {
        if (!this.selectedCollectionItem || this.selectedCollectionStatus === null) {
            this.snackBar.openSnackBar('Selecciona un estado de lectura', 'errorBar');
            return;
        }

        const { kind, item } = this.selectedCollectionItem;
        const requests = collectionStateRequests(this.collectionSrv, { Tipo: kind === 'book' ? 'libro' : 'antologia', Id: item.Id }, {
            status: this.selectedCollectionStatus,
            rating: this.selectedCollectionRating,
            review: this.selectedCollectionReview
        }, {
            status: this.selectedCollectionOriginalStatus,
            rating: this.selectedCollectionOriginalRating,
            review: this.selectedCollectionOriginalReview
        }, this.excludeCollectionActivity);
        if (!Array.isArray(requests)) {
            this.snackBar.openSnackBar(requests.error, 'errorBar');
            return;
        }
        if (requests.length === 0) {
            this.closeCollectionModal();
            return;
        }

        this.isSavingCollection = true;
        forkJoin(requests).pipe(
            switchMap(() => this.collectionSrv.getUniverses())
        ).subscribe({
            next: universes => {
                this.universeStore.setUniverses(universes);
                this.snackBar.openSnackBar('Biblioteca personal actualizada', 'successBar');
                this.closeCollectionModal();
            },
            error: error => {
                this.snackBar.openApiError(error, 'Error al actualizar tu biblioteca');
                this.isSavingCollection = false;
            },
            complete: () => {
                this.isSavingCollection = false;
            }
        });
    }

    getCardLighting(id: number, type: 'book' | 'antology'): Record<string, string> {
        const cacheKey = `${type}-${id}`;
        const cached = this.bookLightingCache.get(cacheKey);
        if (cached)
            return cached;

        const preset = this.bookLightingPresets[Math.floor(Math.random() * this.bookLightingPresets.length)];
        const lighting = { ...preset };
        this.bookLightingCache.set(cacheKey, lighting);
        return lighting;
    }
    
    get universesToShow(): Universe[] {
        return this.visibleUniverses;
    }

    get statusGroups(): StatusCollectionGroup[] {
        const items = this.visibleUniverses.flatMap(universe => [
            ...(universe.Libros ?? []).map(item => ({ kind: 'book' as const, item })),
            ...(universe.Antologias ?? []).map(item => ({ kind: 'antology' as const, item })),
            ...(universe.Sagas ?? []).flatMap(saga => [
                ...(saga.Libros ?? []).map(item => ({ kind: 'book' as const, item })),
                ...(saga.Antologias ?? []).map(item => ({ kind: 'antology' as const, item }))
            ])
        ]);
        return [...this.statusOptions].sort((a, b) => (a.Id === 1 ? -1 : b.Id === 1 ? 1 : 0)).map(option => ({
            id: option.Id,
            label: option.Nombre,
            icon: option.icon,
            items: items.filter(entry => getLatestStatusId(entry.item.Estados) === option.Id)
        })).filter(group => group.items.length > 0);
    }

    get activeStatusGroup(): StatusCollectionGroup | null {
        return this.statusGroups.find(group => group.id === this.activeStatusId) ?? this.statusGroups[0] ?? null;
    }

    isFeaturedRunningItem(entry: CollectionCardItem): boolean {
        return this.activeStatusGroup?.id === 1 && this.activeStatusGroup.items.length === 1 && entry.kind === 'book';
    }

    latestStatusDate(item: BookSimple | Antology): string | null {
        return getLatestStatus(item.Estados)?.Fecha ?? null;
    }

    get collectionModalTitle(): string {
        return this.selectedCollectionItem
            ? `Actualizando ${this.selectedCollectionItem.item.Nombre}`
            : 'Actualizando lectura';
    }

    get canWriteCollectionReview(): boolean {
        return this.selectedCollectionRating !== null;
    }

    setCollectionStatus(statusId: ReadingStatusId): void {
        this.selectedCollectionStatus = statusId;
    }

    setCollectionRating(rating: number | null): void {
        this.selectedCollectionRating = rating;
        if (rating === null)
            this.selectedCollectionReview = '';
    }

    get hasLibraryItems(): boolean {
        return this.getBaseUniversesToShow().length > 0;
    }

    get hasActiveLibraryFilters(): boolean {
        return this.query.trim().length > 0 || this.draftQuery.trim().length > 0 || this.availabilityFilter !== 'all';
    }

    get textFilterChips(): LibraryTextFilterChip[] {
        return parseLibraryTextFilters(this.query);
    }

    get searchResultCount(): number {
        return this.visibleUniverses.reduce((total, universe) => total + this.getTotalBooksFromUniverse(universe), 0);
    }

    clearLibraryFilters(): void {
        this.draftQuery = '';
        this.isSearchSuggestionOpen = false;
        this.librarySearchState.clear();
    }

    onDraftQueryInput(event: Event): void {
        const target = event.target as HTMLInputElement;
        this.draftQuery = target.value;
        this.isSearchSuggestionOpen = this.draftQuery.trim().length > 0;
    }

    commitDraftQuery(scope: LibraryTextFilterScope = 'contains'): void {
        const value = this.draftQuery.trim();
        if (!value)
            return;

        this.librarySearchState.addTextFilter(scope, value);
        this.draftQuery = '';
        this.isSearchSuggestionOpen = false;
    }

    addTextFilter(scope: LibraryTextFilterScope, value: string): void {
        const trimmedValue = value.trim();
        if (!trimmedValue)
            return;

        this.librarySearchState.addTextFilter(scope, trimmedValue);
        this.draftQuery = '';
        this.isSearchSuggestionOpen = false;
    }

    removeTextFilter(rawFilter: string): void {
        this.librarySearchState.removeTextFilter(rawFilter);
    }

    setAvailabilityFilter(filter: LibraryAvailabilityFilter): void {
        this.librarySearchState.setAvailabilityFilter(filter);
    }

    setCollectionView(view: CollectionView): void {
        this.collectionView = view;
        this.storeCollectionView(view);
        if (view === 'statuses') this.ensureActiveStatus();
    }

    setActiveStatus(statusId: ReadingStatusId): void { this.activeStatusId = statusId; }

    getScopeLabel(scope: LibraryTextFilterScope): string {
        return this.textScopeOptions.find(option => option.scope === scope)?.label ?? 'general';
    }

    getSuggestionLabel(scope: LibraryTextFilterScope): string {
        const scopeLabel = this.getScopeLabel(scope);
        return `${scopeLabel}: ${this.draftQuery.trim()}`;
    }

    latestStatusName(item: BookSimple | Antology): string {
        return getLatestStatusName(item.Estados);
    }

    latestStatusClass(item: BookSimple | Antology): string {
        return getStatusClass(getLatestStatus(item.Estados));
    }

    latestStatusIcon(item: BookSimple | Antology): string {
        return getStatusIcon(getLatestStatus(item.Estados));
    }

    completionPercent(book: BookSimple): number {
        const progress = book.PorcentajeCompletado ?? 1;
        return Math.min(100, Math.max(1, progress));
    }

    completionStatusClass(book: BookSimple): string {
        const statusClass = this.latestStatusClass(book);
        if (statusClass === 'leido')
            return 'is-complete';
        if (statusClass === 'en_marcha')
            return 'is-running';
        if (statusClass === 'en_espera')
            return 'is-waiting';
        return 'is-inactive';
    }

    sagaProgressPercent(saga: Saga): number {
        return this.readingProgressPercent(this.getReadableItemsFromSaga(saga));
    }

    universeProgressPercent(universe: Universe): number {
        return this.readingProgressPercent(this.getReadableItemsFromUniverse(universe));
    }

    onSearchInputBlur(): void {
        window.setTimeout(() => {
            this.commitDraftQuery();
            this.isSearchSuggestionOpen = false;
        }, 120);
    }

    openAllPanels(): void {
        this.panelExpansionMode = 'all';
        this.expandAllVisiblePanels();
    }

    closeAllPanels(): void {
        this.panelExpansionMode = 'closed';
        this.collapseAllPanels();
    }

    openRunningBooks(): void {
        this.panelExpansionMode = 'running';
        this.expandRunningBookPanels();
        this.scrollToFirstRunningBook();
    }

    isUniverseExpanded(universe: Universe): boolean {
        return this.expandedUniverseIds.has(universe.Id);
    }

    isSagaExpanded(saga: Saga): boolean {
        return this.expandedSagaIds.has(saga.Id);
    }

    markUniverseExpanded(universeId: number, manual = false): void {
        if (manual) this.panelExpansionMode = 'manual';
        this.expandedUniverseIds.add(universeId);
    }

    markUniverseCollapsed(universeId: number, manual = false): void {
        if (manual) this.panelExpansionMode = 'manual';
        this.expandedUniverseIds.delete(universeId);
    }

    markSagaExpanded(sagaId: number, manual = false): void {
        if (manual) this.panelExpansionMode = 'manual';
        this.expandedSagaIds.add(sagaId);
    }

    // Los paneles de Wood emiten opened/closed también al aplicar [expanded] desde el
    // estado; solo cuenta como gesto manual cuando el estado aún no lo reflejaba.
    onUniversePanelOpened(universeId: number): void {
        if (!this.expandedUniverseIds.has(universeId))
            this.markUniverseExpanded(universeId, true);
    }

    onUniversePanelClosed(universeId: number): void {
        if (this.expandedUniverseIds.has(universeId))
            this.markUniverseCollapsed(universeId, true);
    }

    onSagaPanelOpened(sagaId: number): void {
        if (!this.expandedSagaIds.has(sagaId))
            this.markSagaExpanded(sagaId, true);
    }

    onSagaPanelClosed(sagaId: number): void {
        if (this.expandedSagaIds.has(sagaId))
            this.markSagaCollapsed(sagaId, true);
    }

    markSagaCollapsed(sagaId: number, manual = false): void {
        if (manual) this.panelExpansionMode = 'manual';
        this.expandedSagaIds.delete(sagaId);
    }

    getStandaloneItemCount(universe: Universe): number {
        return (universe.Libros?.length ?? 0) + (universe.Antologias?.length ?? 0);
    }

    /** Lecturas en marcha para «Continúa leyendo», en el orden de la biblioteca. */
    runningBooks(limit: number): BookSimple[] {
        const books: BookSimple[] = [];
        for (const universe of this.universesToShow) {
            for (const saga of universe.Sagas ?? [])
                books.push(...(saga.Libros ?? []));
            books.push(...(universe.Libros ?? []));
        }
        return books.filter(book => this.isRunningBook(book)).slice(0, limit);
    }

    isRunningBook(book: BookSimple): boolean {
        return book.Estados?.[book.Estados.length - 1]?.Nombre === "En marcha";
    }

    private refreshVisibleUniverses(): void {
        if (!this.query.trim() && this.availabilityFilter === 'all') {
            this.visibleUniverses = this.getBaseUniversesToShow();
            this.applyExpansionMode();
            this.ensureActiveStatus();
            return;
        }

        this.visibleUniverses = this.getFilteredUniverses();
        this.applyExpansionMode();
        this.ensureActiveStatus();
    }

    private ensureActiveStatus(): void {
        if (!this.statusGroups.some(group => group.id === this.activeStatusId))
            this.activeStatusId = this.statusGroups[0]?.id ?? null;
    }

    private readStoredCollectionView(): CollectionView {
        const key = this.collectionViewStorageKey();
        if (!key || typeof localStorage === 'undefined') return 'universes';
        return localStorage.getItem(key) === 'statuses' ? 'statuses' : 'universes';
    }

    private storeCollectionView(view: CollectionView): void {
        const key = this.collectionViewStorageKey();
        if (key && typeof localStorage !== 'undefined') localStorage.setItem(key, view);
    }

    /** Por entorno y cuenta de Yosiftware (CAMBIO_DE_CUENTA.md, obligación 4). */
    private collectionViewStorageKey(): string | null { return this.session.accountStorageKey('library-collection-view:'); }

    private getBaseUniversesToShow(): Universe[] {
        const universes = this.universes.filter(u =>
            (u.Libros && u.Libros.length > 0) ||
            (u.Antologias && u.Antologias.length > 0) ||
            (u.Sagas && u.Sagas.some(s => (s.Libros && s.Libros.length > 0) || (s.Antologias && s.Antologias.length > 0)))
        );
        return this.sortUniversesForList(universes);
    }

    private getFilteredUniverses(): Universe[] {
        const searchableItems = this.getSearchableLibraryItems();
        const visibleItemKeys = new Set(
            applyLibrarySearch(searchableItems, this.query, this.availabilityFilter)
                .map(item => item.locationKey)
        );

        const universes = this.universes
            .map(universe => this.cloneUniverseWithVisibleItems(universe, visibleItemKeys))
            .filter((universe): universe is Universe => universe !== null);
        return this.sortUniversesForList(universes);
    }

    private sortUniversesForList(universes: Universe[]): Universe[] {
        return [...universes].sort((a, b) => {
            const aIsEmptyUniverse = this.isEmptyUniverse(a);
            const bIsEmptyUniverse = this.isEmptyUniverse(b);

            if (aIsEmptyUniverse !== bIsEmptyUniverse)
                return aIsEmptyUniverse ? -1 : 1;

            return a.Nombre.localeCompare(b.Nombre, 'es', { sensitivity: 'base' });
        });
    }

    private isEmptyUniverse(universe: Universe): boolean {
        return universe.Id === 1 || universe.Nombre === 'Sin universo';
    }

    private applyExpansionMode(): void {
        if (this.panelExpansionMode === 'manual') {
            const visibleUniverseIds = new Set(this.visibleUniverses.map(universe => universe.Id));
            const visibleSagaIds = new Set(this.visibleUniverses.flatMap(universe => (universe.Sagas ?? []).map(saga => saga.Id)));
            this.expandedUniverseIds = new Set([...this.expandedUniverseIds].filter(id => visibleUniverseIds.has(id)));
            this.expandedSagaIds = new Set([...this.expandedSagaIds].filter(id => visibleSagaIds.has(id)));
            return;
        }

        if (this.panelExpansionMode === 'all' || this.hasActiveLibraryFilters) {
            this.expandAllVisiblePanels();
            return;
        }

        if (this.panelExpansionMode === 'closed') {
            this.collapseAllPanels();
            return;
        }

        this.expandRunningBookPanels();
    }

    private expandAllVisiblePanels(): void {
        this.expandedUniverseIds = new Set(this.visibleUniverses.map(universe => universe.Id));
        this.expandedSagaIds = new Set(this.visibleUniverses.flatMap(universe => (universe.Sagas ?? []).map(saga => saga.Id)));
    }

    private collapseAllPanels(): void {
        this.expandedUniverseIds = new Set<number>();
        this.expandedSagaIds = new Set<number>();
    }

    private expandRunningBookPanels(): void {
        this.expandedUniverseIds = new Set(
            this.visibleUniverses
                .filter(universe => this.universeHasRunningBook(universe))
                .map(universe => universe.Id)
        );
        this.expandedSagaIds = new Set(
            this.visibleUniverses.flatMap(universe =>
                (universe.Sagas ?? [])
                    .filter(saga => this.sagaHasRunningBook(saga))
                    .map(saga => saga.Id)
            )
        );
    }

    private universeHasRunningBook(universe: Universe): boolean {
        return this.getAllBooksFromUniverse(universe).some(book => this.isRunningBook(book));
    }

    private sagaHasRunningBook(saga: Saga): boolean {
        return (saga.Libros ?? []).some(book => this.isRunningBook(book));
    }

    private scrollToFirstRunningBook(): void {
        window.setTimeout(() => {
            const firstRunningBook = this.host.nativeElement.querySelector<HTMLElement>('.is-running-book');
            firstRunningBook?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    }

    /**
     * `/dashboard/books?libro=<id>` o `?antologia=<id>`: abre la biblioteca por esa obra (enlaces internos y externos).
     * El parámetro se quita de la dirección para que volver atrás no lo repita.
     */
    private revealFromRoute(params: Params): void {
        const bookId = Number(params['libro']);
        const anthologyId = Number(params['antologia']);
        const target: LibraryRevealTarget | null = Number.isSafeInteger(bookId) && bookId > 0 ? { type: 'book', id: bookId }
            : Number.isSafeInteger(anthologyId) && anthologyId > 0 ? { type: 'antology', id: anthologyId } : null;
        if (!target)
            return;
        void this.router.navigate([], { relativeTo: this.route, queryParams: { libro: null, antologia: null }, queryParamsHandling: 'merge', replaceUrl: true });
        this.catalogViewState.queuePendingLibraryReveal(target);
        this.revealPendingLibraryItem();
    }

    /**
     * Abre la biblioteca por una obra: la vista por universos, sin búsqueda, con su universo y su saga abiertos y la
     * tarjeta en el centro. Los paneles pasan a «manual»: si no, la próxima vez que se recalcula la colección (al
     * limpiar la búsqueda o al llegar la colección nueva) volvía a cerrar el universo y no había tarjeta a la que ir.
     */
    private revealPendingLibraryItem(): boolean {
        if (this.pendingLibraryRevealScheduled)
            return true;
        // Sin la colección aún no se sabe dónde está: se queda pendiente para cuando llegue.
        if (!this.universeStore.hasLoadedUniverses())
            return false;
        const target = this.catalogViewState.consumePendingLibraryReveal();
        if (!target)
            return false;

        this.pendingLibraryRevealScheduled = true;
        this.pendingScrollRestore = false;
        this.collectionView = 'universes';
        this.storeCollectionView('universes');
        this.draftQuery = '';
        this.librarySearchState.clear();

        this.panelExpansionMode = 'manual';
        const location = this.findLibraryItemLocation(target.type, target.id);
        if (location) {
            this.expandedUniverseIds.add(location.universeId);
            if (location.sagaId !== null)
                this.expandedSagaIds.add(location.sagaId);
        }
        // La orden puede llegar fuera de la zona de Angular: sin marcar la vista, el siguiente repintado (dirigido) se
        // la saltaba; la tarjeta no aparecía hasta otro evento y Wood daba NG0100 en `[expanded]`.
        this.changeDetector.markForCheck();

        this.scrollToLibraryItem(`[data-library-item="${target.type}-${target.id}"]`);
        return true;
    }

    /** Espera a que la tarjeta se pinte (el universo se acaba de abrir) y la centra; lo intenta durante un segundo. */
    private scrollToLibraryItem(selector: string, attempts = 60): void {
        requestAnimationFrame(() => {
            const element = this.host.nativeElement.querySelector<HTMLElement>(selector);
            if (element) {
                element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                this.pendingLibraryRevealScheduled = false;
            } else if (attempts > 1) {
                this.scrollToLibraryItem(selector, attempts - 1);
            } else {
                this.pendingLibraryRevealScheduled = false;
            }
        });
    }

    private findLibraryItemLocation(type: 'book' | 'antology', id: number): { universeId: number; sagaId: number | null } | null {
        for (const universe of this.getBaseUniversesToShow()) {
            const directItems = type === 'book' ? universe.Libros ?? [] : universe.Antologias ?? [];
            if (directItems.some(item => Number(item.Id) === id))
                return { universeId: universe.Id, sagaId: null };
            for (const saga of universe.Sagas ?? []) {
                const sagaItems = type === 'book' ? saga.Libros ?? [] : saga.Antologias ?? [];
                if (sagaItems.some(item => Number(item.Id) === id))
                    return { universeId: universe.Id, sagaId: saga.Id };
            }
        }
        return null;
    }

    private cloneUniverseWithVisibleItems(universe: Universe, visibleItemKeys: Set<string>): Universe | null {
        const visibleSagas = (universe.Sagas ?? [])
            .map(saga => this.cloneSagaWithVisibleItems(universe, saga, visibleItemKeys))
            .filter((saga): saga is Saga => saga !== null);
        const visibleBooks = (universe.Libros ?? []).filter(book =>
            visibleItemKeys.has(this.getItemKey('book', book.Id, universe.Id))
        );
        const visibleAntologies = (universe.Antologias ?? []).filter(antology =>
            visibleItemKeys.has(this.getItemKey('antology', antology.Id, universe.Id))
        );

        if (visibleSagas.length === 0 && visibleBooks.length === 0 && visibleAntologies.length === 0)
            return null;

        return {
            ...universe,
            Sagas: visibleSagas,
            Libros: visibleBooks,
            Antologias: visibleAntologies
        };
    }

    private cloneSagaWithVisibleItems(universe: Universe, saga: Saga, visibleItemKeys: Set<string>): Saga | null {
        const visibleBooks = (saga.Libros ?? []).filter(book =>
            visibleItemKeys.has(this.getItemKey('book', book.Id, universe.Id, saga.Id))
        );
        const visibleAntologies = (saga.Antologias ?? []).filter(antology =>
            visibleItemKeys.has(this.getItemKey('antology', antology.Id, universe.Id, saga.Id))
        );

        if (visibleBooks.length === 0 && visibleAntologies.length === 0)
            return null;

        return {
            ...saga,
            Libros: visibleBooks,
            Antologias: visibleAntologies
        };
    }

    private getSearchableLibraryItems(): SearchableLibraryTreeItem[] {
        return this.universes.flatMap(universe => [
            ...(universe.Libros ?? []).map(book => this.createSearchableItem('book', book, universe)),
            ...(universe.Antologias ?? []).map(antology => this.createSearchableItem('antology', antology, universe)),
            ...(universe.Sagas ?? []).flatMap(saga => [
                ...(saga.Libros ?? []).map(book => this.createSearchableItem('book', book, universe, saga)),
                ...(saga.Antologias ?? []).map(antology => this.createSearchableItem('antology', antology, universe, saga))
            ])
        ]);
    }

    private createSearchableItem(
        kind: 'book' | 'antology',
        item: BookSimple | Antology,
        universe: Universe,
        saga?: Saga
    ): SearchableLibraryTreeItem {
        const status = getLatestLibraryStatus(item.Estados);

        return {
            id: item.Id,
            kind,
            locationKey: this.getItemKey(kind, item.Id, universe.Id, saga?.Id),
            title: item.Nombre,
            authors: item.Autores?.map(author => author.Nombre) ?? [],
            universeName: universe.Nombre,
            sagaName: saga?.Nombre,
            status,
            isPurchased: isPurchasedLibraryStatus(status)
        };
    }

    private getItemKey(kind: 'book' | 'antology', id: number, universeId: number, sagaId?: number): string {
        return `${kind}-${universeId}-${sagaId ?? 'root'}-${id}`;
    }
    
    getAuthors(authors: Author[]): string[] {
        let names: string[] = [];
        authors.forEach(a => names.push(a.Nombre));
        return names;
    }

    getExpanded(libros: BookSimple[]): boolean {
        return libros?.some(
            libro => libro.Estados?.[libro.Estados.length - 1]?.Nombre === "En marcha"
        ) ?? false;
    }
    
    getTotalBooksFromUniverse(universe: Universe): number {
        const propios = universe.Libros || [];
        const deSagas = universe.Sagas?.flatMap(s => s.Libros || []) ?? [];
        const Apropios = universe.Antologias || [];
        const AdeSagas = universe.Sagas?.flatMap(s => s.Antologias || []) ?? [];
        return [...propios, ...deSagas, ...Apropios, ...AdeSagas].length;
    }
    
    getTotalBooksFromSaga(saga: Saga): number {
        const propios = saga.Libros || [];
        const Apropios = saga.Antologias || [];
        return [...propios, ...Apropios].length;
    }

    private getReadableItemsFromSaga(saga: Saga): (BookSimple | Antology)[] {
        return [
            ...(saga.Libros || []),
            ...(saga.Antologias || [])
        ];
    }

    private getReadableItemsFromUniverse(universe: Universe): (BookSimple | Antology)[] {
        return [
            ...(universe.Libros || []),
            ...(universe.Antologias || []),
            ...(universe.Sagas?.flatMap(saga => this.getReadableItemsFromSaga(saga)) ?? [])
        ];
    }

    private readingProgressPercent(items: (BookSimple | Antology)[]): number {
        if (!items.length)
            return 0;

        const readItems = items.filter(item => this.latestStatusClass(item) === 'leido').length;
        return Math.round((readItems / items.length) * 100);
    }
    
    getAllBooksFromUniverse(universe: Universe): BookSimple[] {
        const propios = universe.Libros || [];
        const deSagas = universe.Sagas?.flatMap(s => s.Libros || []) ?? [];
        return [...propios, ...deSagas];
    }

    get isDesktopLayout(): boolean {
        return this.adaptiveLayout.snapshot.isDesktop;
    }

    get isMobilePresentation(): boolean {
        return this.presentation.snapshot.isMobilePresentationActive;
    }

    get isWebPresentation(): boolean {
        return this.presentation.snapshot.activeMode === 'web';
    }

    get mobileController(): this {
        return this;
    }

    toggleFilters(): void {
        this.filtersOpen = !this.filtersOpen;
        if (!this.filtersOpen)
            this.isSearchSuggestionOpen = false;
    }

    @HostListener('scroll')
    rememberScrollPosition(): void {
        if (!this.pendingScrollRestore)
            this.librarySearchState.setScrollTop(this.host.nativeElement.scrollTop);
    }

    /**
     * Al volver de la ficha que se abrió desde aquí («Ver ediciones»), los paneles que estaban abiertos: la Biblioteca
     * entra cerrada (`627d3e46`) y, sin ellos, la persona volvía a una lista plegada lejos de la obra.
     */
    private restoreLibraryPanels(panels: LibraryPanels | null): void {
        if (!panels)
            return;
        this.panelExpansionMode = 'manual';
        this.expandedUniverseIds = new Set(panels.universes);
        this.expandedSagaIds = new Set(panels.sagas);
    }

    private restoreScrollPosition(): void {
        if (!this.pendingScrollRestore)
            return;
        requestAnimationFrame(() => {
            const savedScrollTop = this.librarySearchState.state.scrollTop;
            if (savedScrollTop > 0)
                this.host.nativeElement.scrollTop = savedScrollTop;
            this.pendingScrollRestore = false;
        });
    }

}
