package es.yosiftware.libros.ui.catalogo

import es.yosiftware.libros.datos.modelos.PeticionDeCatalogo
import java.time.YearMonth

// Las peticiones de catálogo de la vista Mobile (catalog.component.ts en 5dc3120): pedir un libro nuevo (el botón «+»),
// proponer una corrección de la ficha abierta y corregir una petición devuelta antes de reenviarla. Sin red ni Compose.

/**
 * Para qué es la petición (`CatalogEntityType`). La vista Mobile pide libros y corrige libros o antologías; autores,
 * universos y sagas solo llegan al corregir una devuelta que se pidió en la web.
 */
enum class TipoDePeticion(val api: String, val etiqueta: String, private val nueva: String) {
    LIBRO("libro", "Libro", "Pedir nuevo libro"),
    ANTOLOGIA("antologia", "Antología", "Pedir nueva antología"),
    AUTOR("autor", "Autor", "Pedir nuevo autor"),
    UNIVERSO("universo", "Universo", "Pedir nuevo universo"),
    SAGA("saga", "Saga", "Pedir nueva saga");

    /** Libros y antologías llevan ISBN, fecha y sinopsis (`isBookLikeRequest`); el resto, solo nombre y comentario. */
    val esObra: Boolean get() = this == LIBRO || this == ANTOLOGIA

    /** El título de un alta (`requestModalTitle`). */
    val tituloDeAlta: String get() = nueva

    companion object {
        fun de(api: String): TipoDePeticion? = entries.firstOrNull { it.api == api }
    }
}

/** El formulario de una petición, con lo que la persona escribe. */
data class FormularioDePeticion(
    val tipo: TipoDePeticion,
    /** `null` en un alta; el id de la entidad en una corrección. */
    val entidadId: Int? = null,
    val nombre: String = "",
    val isbn: String = "",
    val fechaPublicacion: String = "",
    val sinopsis: String = "",
    val comentario: String = "",
    val errorDeIsbn: String = "",
    /**
     * El id de la petición devuelta que se corrige para reenviarla (`resendingRequest`), o `null` si es una petición
     * nueva. Al enviarla se reenvía esa (`responder`) en vez de crear otra, y no cuenta para el cupo de activas.
     */
    val reenvio: Int? = null,
    /**
     * Al corregir una devuelta, su respuesta de moderación (`ComentarioResolucion`, sin espacios de sobra): va arriba
     * del formulario en lugar del título, porque el formulario tapa la tarjeta (estilos pendientes, D1a). Vacía si no
     * la tiene.
     */
    val respuesta: String = "",
) {
    val esCorreccion: Boolean get() = entidadId != null
    val esReenvio: Boolean get() = reenvio != null
    val accion: String get() = if (esCorreccion) "edicion" else "alta"

    /**
     * «Pedir nuevo libro» o «Proponer corrección de libro» (`requestModalTitle`). Al corregir una devuelta, ninguno: arriba
     * va su [respuesta] (D1a) y, sin ella, solo la X (D1b).
     */
    val titulo: String
        get() = when {
            esReenvio -> ""
            esCorreccion -> "Proponer corrección de ${tipo.etiqueta.lowercase()}"
            else -> tipo.tituloDeAlta
        }

    val boton: String get() = if (esReenvio) "Reenviar" else "Enviar"

    val etiquetaDeNombre: String get() = if (esCorreccion) "Nombre correcto" else "Nombre"
    val etiquetaDeIsbn: String get() = if (esCorreccion) "ISBN correcto" else "ISBN *"
    val etiquetaDeComentario: String get() = if (esCorreccion) "Coméntanos qué deberíamos cambiar" else "Nota con más detalles"

    /** La sinopsis va en las altas de obra y, al reenviar, también en sus correcciones, como en la web. */
    val conSinopsis: Boolean get() = tipo.esObra && (!esCorreccion || esReenvio)

    companion object {
        fun alta(tipo: TipoDePeticion) = FormularioDePeticion(tipo)

        /** Una corrección empieza con el nombre, el ISBN y la fecha que tiene la ficha (`openCorrectionRequest`). */
        fun correccion(tipo: TipoDePeticion, id: Int, nombre: String, isbn: String?, fecha: String?) =
            FormularioDePeticion(tipo, id, nombre, isbn.orEmpty(), fecha.orEmpty())

        /**
         * «Corregir datos» de una petición devuelta (`openResendRequest`): el mismo formulario, relleno con su `Payload`,
         * con su tipo, su acción, su entidad y su respuesta de moderación. `null` si no se corrige así: las de tipo `otro` (y las que no conoce esta
         * versión) solo se reenvían con un comentario.
         */
        fun reenvio(peticion: PeticionDeCatalogo): FormularioDePeticion? {
            if (peticion.estado != "devuelta") return null
            val tipo = TipoDePeticion.de(peticion.tipoEntidad) ?: return null
            if (peticion.accion != "alta" && peticion.accion != "edicion") return null
            val entidadId = if (peticion.accion == "edicion") peticion.entidadId ?: return null else null
            return FormularioDePeticion(
                tipo = tipo,
                entidadId = entidadId,
                nombre = peticion.textoDelPayload("Nombre"),
                isbn = peticion.textoDelPayload("ISBN"),
                fechaPublicacion = peticion.textoDelPayload("FechaPublicacion"),
                sinopsis = peticion.textoDelPayload("Sinopsis"),
                comentario = peticion.textoDelPayload("Comentario"),
                reenvio = peticion.id,
                respuesta = peticion.comentarioResolucion?.trim().orEmpty(),
            )
        }
    }
}

/** Lo que pasa al intentar enviar: o el error que se enseña (y si es del ISBN), o lo que se manda. */
sealed interface ResultadoDeValidacion {
    data class ErrorDeIsbn(val mensaje: String) : ResultadoDeValidacion
    data class Error(val mensaje: String) : ResultadoDeValidacion
    data class Listo(val datos: Map<String, String>) : ResultadoDeValidacion
}

object Peticiones {
    const val LIMITE_ACTIVAS = 5

    /** Las comprobaciones de `submitRequest`, en su orden, y la carga útil (`buildRequestPayload`) sin campos vacíos. */
    fun validar(formulario: FormularioDePeticion): ResultadoDeValidacion {
        val isbn = formulario.isbn.trim()
        val obra = formulario.tipo.esObra
        if (obra && (!formulario.esCorreccion || isbn.isNotEmpty()) && !isbnValido(formulario.isbn))
            return ResultadoDeValidacion.ErrorDeIsbn("Indica un ISBN-10 o ISBN-13 válido para el alta.")
        if (obra && !fechaValida(formulario.fechaPublicacion.trim()))
            return ResultadoDeValidacion.Error("Escribe un año, un año y mes o una fecha completa válidos")
        // ISBN, fecha y sinopsis solo en libros y antologías; y la sinopsis, solo si el formulario la enseña.
        val datos = linkedMapOf(
            "Nombre" to formulario.nombre.trim(),
            "ISBN" to if (obra) isbn else "",
            "FechaPublicacion" to if (obra) formulario.fechaPublicacion.trim() else "",
            "Sinopsis" to if (formulario.conSinopsis) formulario.sinopsis.trim() else "",
            "Comentario" to formulario.comentario.trim(),
        ).filterValues { it.isNotEmpty() }
        if (datos.isEmpty()) return ResultadoDeValidacion.Error("Indica al menos un dato o comentario para la petición")
        return ResultadoDeValidacion.Listo(datos)
    }

    /** El ISBN sin espacios ni guiones y en mayúsculas (`normalizeIsbn`). */
    fun normalizarIsbn(valor: String): String = valor.replace(Regex("[\\s-]"), "").uppercase()

    /** Formato, prefijo 978/979 y dígito de control; el ISBN-10 sin convertir, y nunca todo ceros (`isValidIsbn`). */
    fun isbnValido(valor: String): Boolean {
        val isbn = normalizarIsbn(valor)
        if (Regex("^(978|979)\\d{10}$").matches(isbn))
            return isbn.mapIndexed { i, c -> (c - '0') * (if (i % 2 == 1) 3 else 1) }.sum() % 10 == 0
        if (Regex("^\\d{9}[\\dX]$").matches(isbn) && !Regex("^0+$").matches(isbn))
            return isbn.mapIndexed { i, c -> (if (c == 'X') 10 else c - '0') * (10 - i) }.sum() % 11 == 0
        return false
    }

    /** Vacía, «AAAA», «AAAA-MM» o «AAAA-MM-DD» de verdad (`validPublicationDate`). */
    fun fechaValida(valor: String): Boolean {
        if (valor.isEmpty()) return true
        val partes = Regex("^(\\d{4})(?:-(\\d{2})(?:-(\\d{2}))?)?$").find(valor) ?: return false
        val anio = partes.groupValues[1].toInt()
        val mes = partes.groupValues[2].takeIf { it.isNotEmpty() }?.toInt() ?: 1
        val dia = partes.groupValues[3].takeIf { it.isNotEmpty() }?.toInt() ?: 1
        if (mes !in 1..12 || dia < 1) return false
        return dia <= YearMonth.of(anio, mes).lengthOfMonth()
    }

    /** «3 de 5 peticiones activas» y si ya no caben más. */
    fun etiquetaDeActivas(activas: Int): String = "$activas de $LIMITE_ACTIVAS peticiones activas"
}
