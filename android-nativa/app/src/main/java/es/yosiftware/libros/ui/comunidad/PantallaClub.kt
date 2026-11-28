package es.yosiftware.libros.ui.comunidad

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import es.yosiftware.libros.datos.modelos.DetalleDeClub
import es.yosiftware.libros.datos.modelos.visible
import es.yosiftware.libros.ui.adaptable.LocalVentana
import es.yosiftware.libros.ui.componentes.Avatar
import es.yosiftware.libros.ui.componentes.Boton
import es.yosiftware.libros.ui.componentes.FilaDeLista
import es.yosiftware.libros.ui.componentes.BotonesDeDialogo
import es.yosiftware.libros.ui.componentes.BotonDeIcono
import es.yosiftware.libros.ui.componentes.Cargando
import es.yosiftware.libros.ui.componentes.Chip
import es.yosiftware.libros.ui.componentes.ListaVacia
import es.yosiftware.libros.ui.componentes.DialogoDeConfirmacion
import es.yosiftware.libros.ui.componentes.DialogoModal
import es.yosiftware.libros.ui.componentes.Superficie
import es.yosiftware.libros.ui.componentes.Tarjeta
import es.yosiftware.libros.ui.componentes.TextoTitulo
import es.yosiftware.libros.ui.componentes.VarianteDeBoton
import es.yosiftware.libros.ui.estadisticas.FilasDeEstadistica
import es.yosiftware.libros.ui.tema.Alturas
import es.yosiftware.libros.ui.tema.Espacios
import es.yosiftware.libros.ui.tema.Fuentes
import es.yosiftware.libros.ui.tema.Iconos
import es.yosiftware.libros.ui.tema.LocalColores
import es.yosiftware.libros.ui.tema.Radios
import es.yosiftware.libros.ui.tema.Textos
import es.yosiftware.libros.ui.tema.rem
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter

// El detalle del club en la APK: src/app/components/mobile/social/mobile-club-detail-view/, con el Sass de la APK de
// Capacitor (5dc3120). Las secciones son tarjetas plegables (`<details>`), la de Lecturas abierta al entrar.

/** Lo que el detalle necesita de fuera: volver, la web social (los dos pasos) y el chat. */
class AccionesDelClub(
    val volver: () -> Unit,
    val abrirWebSocial: (String) -> Unit,
    /** «Abrir chat»: la conversación del club en el chat de la plataforma (hito 12). */
    val abrirChat: (Long) -> Unit,
)

@Composable
fun PantallaClub(vm: ClubViewModel, acciones: AccionesDelClub) {
    val ancha = LocalVentana.current.anchoDp >= 600
    LaunchedEffect(vm.id) { if (vm.club == null && vm.eliminado == null) vm.recargar() }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(if (ancha) Espacios.e4 else Espacios.e3),
        verticalArrangement = Arrangement.spacedBy(Espacios.e4),
    ) {
        val club = vm.club
        if (vm.cargando || club == null) BotonDeIcono(Iconos.arrowBack, "Volver a los clubes", acciones.volver)
        when {
            vm.cargando -> Cargando("Cargando el club", alturaMinima = 280.dp)
            vm.error.isNotEmpty() -> EstadoDePantalla(
                Iconos.cloudOff, vm.error, titulo = "No pudimos abrir el club", error = true, tamanoIcono = 52, alturaMinima = 280,
                boton = "Reintentar" to { vm.recargar() },
            )
        }
        vm.eliminado?.let { nombre -> Eliminado(vm, nombre) }
        when (vm.espera) {
            EsperaAlFeed.ESPERANDO -> Mensaje("Ya estás dentro en Yosiftware. Libros tarda unos segundos (a veces unos minutos) en abrirte el club: lo seguimos comprobando.")
            EsperaAlFeed.AGOTADA -> Mensaje("Libros todavía no ha recibido tu entrada en el club. Puede tardar unos minutos más.", accion = "Comprobar de nuevo" to vm::empezarEspera)
            EsperaAlFeed.NADA -> Unit
        }
        if (!vm.cargando && club != null) {
            Cabecera(vm, club, acciones, ancha)
            if (vm.mensajeDeAccion.isNotEmpty()) {
                Mensaje(vm.mensajeDeAccion, accion = if (vm.ayudaDosPasos) "Activar la verificación en dos pasos" to { acciones.abrirWebSocial(MensajesDeEspacios.VISTA_DE_SEGURIDAD) } else null)
            }
            if (vm.necesitaDosPasos) {
                Mensaje("El club exige la verificación en dos pasos: hasta que la actives, tu acceso está en pausa.", error = true,
                    accion = "Activarla" to { acciones.abrirWebSocial(MensajesDeEspacios.VISTA_DE_SEGURIDAD) })
            }
            if (vm.errorDeSeccion.isNotEmpty()) Mensaje(vm.errorDeSeccion, error = true, accion = "Reintentar" to { vm.recargar() })
            Metricas(club)
            if (vm.abierto) {
                Tarjeta(Modifier.fillMaxWidth()) {
                    Text("Autores más leídos", Modifier.semantics { heading() }, color = LocalColores.current.tinta, style = Textos.filaPrincipal)
                    Box(Modifier.padding(top = Espacios.e3)) {
                        FilasDeEstadistica(vm.autores, ordenadas = true, vacio = "Aún no hay datos suficientes: hacen falta tres lectores del club que compartan sus estadísticas.")
                    }
                }
            }
            SeccionesDelClub(vm, club, acciones, ancha)
        }
    }
    vm.confirmacion?.let { DialogoDeConfirmacion(it.texto, vm::cancelarConfirmacion, vm::aceptarConfirmacion) }
    vm.denuncia?.let { DialogoDeDenuncia(vm) }
    if (vm.hojaDeSolicitud) DialogoDeSolicitud(vm)
}

/** `.m-club-detail__message`: en el contenedor primario o, si es un error, en el de error; con su acción subrayada. */
@Composable
private fun Mensaje(texto: String, error: Boolean = false, accion: Pair<String, () -> Unit>? = null) {
    val colores = LocalColores.current
    val tinta = if (error) colores.error else colores.sobreContenedorPrimario
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(Radios.sm)).background(if (error) colores.contenedorError else colores.contenedorPrimario)
            .padding(horizontal = Espacios.e4, vertical = Espacios.e3),
        verticalArrangement = Arrangement.spacedBy(Espacios.e1),
    ) {
        Text(texto, color = tinta, style = Textos.cuerpo)
        accion?.let { (etiqueta, accionar) ->
            Text(
                etiqueta, Modifier.clickable(role = Role.Button, onClick = accionar).padding(vertical = Espacios.e1),
                color = tinta, style = Textos.cuerpo.copy(fontWeight = FontWeight.ExtraBold, textDecoration = androidx.compose.ui.text.style.TextDecoration.Underline),
            )
        }
    }
}

/** El club eliminado, visto por quien puede restaurarlo: el título, «Restaurar club» y, plegado, qué se conserva (D4b). */
@Composable
private fun Eliminado(vm: ClubViewModel, nombre: String) {
    Tarjeta(Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Espacios.e3)) {
            TextoTitulo("$nombre está eliminado")
            Boton(if (vm.restaurando) "Restaurando…" else "Restaurar club", vm::restaurar, habilitado = !vm.restaurando)
            if (vm.mensajeDeAccion.isNotEmpty()) Mensaje(vm.mensajeDeAccion)
            QueSeConserva()
        }
    }
}

/** «Qué se conserva», bajo un borde, con la flecha que gira; al abrirlo, la frase entera (el `<details>` de la web). */
@Composable
private fun QueSeConserva() {
    val colores = LocalColores.current
    var abierta by rememberSaveable { mutableStateOf(false) }
    val giro by animateFloatAsState(if (abierta) 180f else 0f, label = "flecha")
    Column(Modifier.widthIn(max = 360.dp).fillMaxWidth()) {
        Row(
            Modifier.fillMaxWidth().heightIn(min = Alturas.tactilMinimo)
                .drawBehind { drawLine(colores.contorno, Offset(0f, 0f), Offset(size.width, 0f), 1.dp.toPx()) }
                .clickable(role = Role.Button) { abierta = !abierta }
                .semantics { stateDescription = if (abierta) "Desplegado" else "Plegado" },
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("Qué se conserva", Modifier.weight(1f), color = colores.tintaSuave, style = Textos.cuerpo.copy(fontSize = 13.sp, fontWeight = FontWeight.Bold, lineHeight = 1.em))
            Icon(painterResource(Iconos.expandMore), contentDescription = null, tint = colores.tintaSuave, modifier = Modifier.size(20.dp).rotate(giro))
        }
        if (abierta) {
            Text(
                "Se conservan el histórico y los miembros; el acceso y el chat siguen revocados.",
                Modifier.padding(bottom = Espacios.e2), color = colores.tintaSuave, style = Textos.cuerpo,
            )
        }
    }
}

/** `.m-club-detail__hero`: el nombre, la descripción y las acciones de pertenencia. */
@Composable
private fun Cabecera(vm: ClubViewModel, club: DetalleDeClub, acciones: AccionesDelClub, ancha: Boolean) {
    val colores = LocalColores.current
    Tarjeta(Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Espacios.e4)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Espacios.e2)) {
                BotonDeIcono(Iconos.arrowBack, "Volver a los clubes", acciones.volver)
                Column(Modifier.weight(1f).padding(top = Espacios.e1), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    TextoTitulo(club.nombre)
                    EtiquetasDeClubes.visibilidad(club.visibilidad).takeIf { it.isNotEmpty() }?.let { Chip(it) }
                }
            }
            // La descripción, como texto: los saltos de línea se conservan (la web los perdía). Sin ella, nada.
            club.descripcionMarkdown?.takeIf { it.isNotBlank() }?.let { Text(it, color = colores.tintaSuave, style = Textos.apoyo) }
            val botones: @Composable (Modifier) -> Unit = { ancho ->
                if (vm.puedeUnirse && vm.solicitudPropia) {
                    Box(ancho.heightIn(min = 44.dp), contentAlignment = Alignment.Center) {
                        Text("Solicitud enviada", color = colores.primario, style = Textos.filaPrincipal, textAlign = TextAlign.Center)
                    }
                    Boton(if (vm.retirandoSolicitud) "Retirando…" else "Retirar solicitud", vm::retirarSolicitud, ancho, variante = VarianteDeBoton.Contorno, habilitado = !vm.retirandoSolicitud)
                } else if (vm.puedeUnirse) {
                    Boton(
                        when {
                            vm.uniendose -> "Enviando…"
                            vm.abierto -> "Unirme"
                            else -> "Solicitar acceso"
                        },
                        vm::unirseOSolicitar, ancho, habilitado = !vm.uniendose,
                    )
                }
                if (vm.esMiembro) {
                    Boton("Abrir chat", { club.conversacionId?.let(acciones.abrirChat) }, ancho, habilitado = vm.chatDisponible)
                }
                if (!vm.esPropietario) {
                    Boton(if (vm.denunciandoClub) "Enviando…" else "Denunciar", vm::denunciarClub, ancho, VarianteDeBoton.Peligro, habilitado = !vm.denunciandoClub)
                }
            }
            // En el móvil, en una fila repartida (no un botón por línea: petición del propietario, 06/11/2026).
            if (ancha) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Espacios.e2, Alignment.End)) { botones(Modifier) }
            } else {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Espacios.e2)) { botones(Modifier.weight(1f)) }
            }
            // Sin chat siendo miembro, el porqué, en una línea: es lo único que explica el botón apagado.
            if (vm.esMiembro && !vm.chatDisponible) Text(vm.motivoSinChat, color = colores.tintaSuave, style = Textos.nota)
        }
    }
}

/**
 * `.m-club-detail__metrics`: Miembros y Publicaciones, en dos columnas (la web dejaba la rejilla de tres de cuando
 * había «Mensajes»: un hueco a la derecha). El número y su nombre, sin icono (ronda 1 de interfaz).
 */
@Composable
private fun Metricas(club: DetalleDeClub) {
    val colores = LocalColores.current
    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(Espacios.e2)) {
        listOf(club.miembrosActivos to "Miembros", club.publicaciones to "Publicaciones").forEach { (valor, etiqueta) ->
            Column(
                Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(Radios.sm)).background(colores.contenedorPrimario).padding(Espacios.e3),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Text("$valor", color = colores.tinta, style = Textos.cuerpo.copy(fontFamily = Fuentes.display, fontWeight = FontWeight.SemiBold, fontSize = rem(1.35), lineHeight = rem(1.35)))
                Text(etiqueta, color = colores.tintaSuave, style = Textos.cuerpo.copy(fontSize = rem(0.68)), maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

// --- Secciones. ---

/** Una sección plegable del club: su título, si se abre al entrar y su cuerpo. */
private class SeccionDelClub(val titulo: String, val abiertaAlEntrar: Boolean = false, val contenido: @Composable ColumnScope.() -> Unit)

/**
 * Las secciones del club. En el móvil, una debajo de otra; desde 600 dp, en dos columnas, y la abierta ocupa las dos
 * (ronda 1 de interfaz, M5): las plegadas se emparejan en el orden de la lista y una que se queda sola antes de una
 * abierta ocupa media fila.
 */
@Composable
private fun SeccionesDelClub(vm: ClubViewModel, club: DetalleDeClub, acciones: AccionesDelClub, ancha: Boolean) {
    val secciones = buildList {
        add(SeccionDelClub("Lecturas", abiertaAlEntrar = true) { Lecturas(vm, ancha) })
        if (vm.lecturas.isNotEmpty() && vm.esMiembro) add(SeccionDelClub("Mi progreso") { MiProgreso(vm, ancha) })
        add(SeccionDelClub("Hitos") { Hitos(vm, ancha) })
        add(SeccionDelClub("Calendario") { Calendario(vm, ancha) })
        if (vm.esMiembro) {
            add(SeccionDelClub("Publicaciones") { Publicaciones(vm) })
        }
        add(SeccionDelClub("Debates") { Debates(vm, ancha) })
        add(SeccionDelClub("Encuestas") { Encuestas(vm) })
        add(SeccionDelClub("Miembros") { Miembros(vm, club, ancha) })
    }
    var abiertas by rememberSaveable { mutableStateOf(secciones.filter { it.abiertaAlEntrar }.map { it.titulo }) }
    val alternar: (String) -> Unit = { titulo -> abiertas = if (titulo in abiertas) abiertas - titulo else abiertas + titulo }
    if (!ancha) {
        secciones.forEach { SeccionPlegable(it, it.titulo in abiertas, alternar) }
        return
    }
    val filas = mutableListOf<List<SeccionDelClub>>()
    var sola: SeccionDelClub? = null
    secciones.forEach { seccion ->
        val pendiente = sola
        when {
            seccion.titulo in abiertas -> {
                if (pendiente != null) filas += listOf(pendiente)
                sola = null
                filas += listOf(seccion)
            }
            pendiente == null -> sola = seccion
            else -> {
                filas += listOf(pendiente, seccion)
                sola = null
            }
        }
    }
    sola?.let { filas += listOf(it) }
    Column(verticalArrangement = Arrangement.spacedBy(Espacios.e3)) {
        filas.forEach { fila ->
            val unica = fila.singleOrNull()
            if (unica != null && unica.titulo in abiertas) {
                SeccionPlegable(unica, abierta = true, alternar)
            } else {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Espacios.e3)) {
                    fila.forEach { Box(Modifier.weight(1f)) { SeccionPlegable(it, abierta = false, alternar) } }
                    if (fila.size == 1) Box(Modifier.weight(1f))
                }
            }
        }
    }
}

/** `.m-club-section`: la cabecera con el título y la flecha, sin icono ni subtítulo (ronda 1 de interfaz); el cuerpo, al abrirla. */
@Composable
private fun SeccionPlegable(seccion: SeccionDelClub, abierta: Boolean, alternar: (String) -> Unit) {
    val colores = LocalColores.current
    val giro by animateFloatAsState(if (abierta) 180f else 0f, label = "flecha")
    Superficie(Modifier.fillMaxWidth()) {
        Row(
            Modifier.fillMaxWidth().heightIn(min = 56.dp).clickable(role = Role.Button) { alternar(seccion.titulo) }
                .then(if (abierta) Modifier.drawBehind { drawLine(colores.contorno, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx()) } else Modifier)
                .padding(start = Espacios.e4, end = Espacios.e3, top = Espacios.e2, bottom = Espacios.e2),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Espacios.e3),
        ) {
            Text(
                seccion.titulo, Modifier.weight(1f).semantics { heading() }, color = colores.tinta,
                style = Textos.cuerpo.copy(fontFamily = Fuentes.display, fontWeight = FontWeight.SemiBold, fontSize = rem(1.05), lineHeight = rem(1.26)),
                maxLines = 1, overflow = TextOverflow.Ellipsis,
            )
            Icon(painterResource(Iconos.expandMore), contentDescription = if (abierta) "Plegar" else "Desplegar", tint = colores.tintaSuave, modifier = Modifier.rotate(giro))
        }
        if (abierta) {
            Column(Modifier.fillMaxWidth().padding(Espacios.e4), verticalArrangement = Arrangement.spacedBy(Espacios.e3), content = seccion.contenido)
        }
    }
}

/** `.m-club-row`: el título, la línea pequeña, el párrafo y, si hay, una acción; sin icono (ronda 1 de interfaz). */
@Composable
private fun FilaDeClub(titulo: String, pequena: String?, parrafo: String? = null, accion: (@Composable () -> Unit)? = null) {
    val colores = LocalColores.current
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(Radios.sm)).background(colores.superficieContenedor).padding(Espacios.e3),
        horizontalArrangement = Arrangement.spacedBy(Espacios.e3),
    ) {
        Column(Modifier.weight(1f)) {
            Text(titulo, color = colores.tinta, style = Textos.filaPrincipal)
            if (!pequena.isNullOrEmpty()) Text(pequena, Modifier.padding(top = 3.dp), color = colores.tintaSuave, style = Textos.filaSecundaria)
            if (!parrafo.isNullOrEmpty()) Text(parrafo, Modifier.padding(top = Espacios.e2), color = colores.tintaSuave, style = Textos.cuerpo)
        }
        accion?.invoke()
    }
}

/** Una lista vacía de una sección: dos o tres palabras en gris ([ListaVacia], más baja). */
@Composable
private fun Vacio(texto: String) {
    ListaVacia(texto, alturaMinima = 56.dp)
}

@Composable
private fun ErrorEnSeccion(texto: String) {
    if (texto.isNotEmpty()) Text(texto, color = LocalColores.current.error, style = Textos.cuerpo)
}

/** `.m-club-form`: separado por una raya, con 12 dp entre campos y el botón a la derecha. */
@Composable
private fun Formulario(contenido: @Composable ColumnScope.() -> Unit) {
    val colores = LocalColores.current
    Column(
        Modifier.fillMaxWidth().drawBehind { drawLine(colores.contorno, Offset(0f, 0f), Offset(size.width, 0f), 1.dp.toPx()) }.padding(top = Espacios.e3),
        verticalArrangement = Arrangement.spacedBy(Espacios.e3),
        content = contenido,
    )
}

/**
 * `.m-club-form__columns`: dos campos cortos (inicio y final, página y capítulo…) en dos columnas, también en el móvil
 * (petición del propietario, 06/11/2026: no gastar una línea por campo).
 */
@Composable
private fun Columnas(contenido: @Composable (Modifier) -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Espacios.e2)) { contenido(Modifier.weight(1f)) }
}

// Con el año en dos cifras: cabe en media anchura, con el inicio y el final en la misma fila.
private val formatoDeFecha = DateTimeFormatter.ofPattern("dd/MM/yy HH:mm")

/**
 * El `datetime-local` de la web: el campo con la fecha y la hora, que abre los selectores del sistema (los mismos que
 * abría la WebView). Con valor, la X lo vacía.
 */
@Composable
private fun CampoDeFechaYHora(etiqueta: String, valor: LocalDateTime?, alCambiar: (LocalDateTime?) -> Unit, modifier: Modifier = Modifier) {
    val colores = LocalColores.current
    val contexto = LocalContext.current
    val forma = RoundedCornerShape(Radios.sm)
    Column(modifier, verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Text(etiqueta, color = colores.tintaSuave, style = Textos.cuerpo.copy(fontSize = rem(0.75), fontWeight = FontWeight.ExtraBold))
        Row(
            Modifier.fillMaxWidth().heightIn(min = 48.dp).clip(forma).background(colores.superficie).border(1.dp, colores.contornoFuerte, forma)
                .clickable(role = Role.Button) {
                    val base = valor ?: LocalDateTime.now().withSecond(0).withNano(0)
                    DatePickerDialog(contexto, { _, anio, mes, dia ->
                        TimePickerDialog(contexto, { _, hora, minuto ->
                            alCambiar(LocalDateTime.of(anio, mes + 1, dia, hora, minuto))
                        }, base.hour, base.minute, true).show()
                    }, base.year, base.monthValue - 1, base.dayOfMonth).show()
                }
                .padding(start = Espacios.e3),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(valor?.format(formatoDeFecha) ?: "Fecha y hora", Modifier.weight(1f), color = if (valor == null) colores.tintaSuave else colores.tinta, style = Textos.cuerpo.copy(fontSize = rem(0.9)), maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis)
            if (valor != null) BotonDeIcono(Iconos.close, "Quitar $etiqueta", { alCambiar(null) }, color = colores.tintaSuave)
            else Icon(painterResource(Iconos.calendarToday), contentDescription = null, tint = colores.tintaSuave, modifier = Modifier.padding(end = Espacios.e3))
        }
    }
}

/** Un selector con «ninguno» delante (`[ngValue]="null"`). */
@Composable
private fun SelectorConNinguno(ninguno: String, opciones: List<Pair<Int, String>>, elegida: Int?, alElegir: (Int?) -> Unit, modifier: Modifier = Modifier) {
    SelectorDeFormulario(listOf<Pair<Int?, String>>(null to ninguno) + opciones, elegida, alElegir, modifier)
}

@Composable
private fun Lecturas(vm: ClubViewModel, ancha: Boolean) {
    if (vm.cargandoLecturas) Cargando("Cargando las lecturas", alturaMinima = 56.dp, tamano = 24.dp)
    vm.lecturas.forEach { lectura ->
        val desde = lectura.fechaInicio?.let { " · Desde ${FechasDeClubes.dia(it)}" }.orEmpty()
        FilaDeClub(vm.etiquetaDeLectura(lectura), (if (lectura.activa) "Lectura actual" else "Lectura cerrada") + desde)
    }
    if (!vm.cargandoLecturas && vm.lecturas.isEmpty()) Vacio(if (vm.esMiembro) "Sin lecturas" else "Solo para miembros")
    if (vm.puedeGestionar) {
        Formulario {
            SelectorDeFormulario(listOf("libro" to "Libro", "saga" to "Saga", "universo" to "Universo", "antologia" to "Antología"), vm.tipoDeObjetivo, vm::elegirTipoDeObjetivo)
            val obras = vm.obrasDelTipo
            SelectorConNinguno("Elige una obra de tu colección", obras, vm.objetivoId, vm::elegirObjetivo)
            CampoDeFormulario(vm.notaDeLectura, vm::escribirNota, "Nota visible opcional", maximo = 1000)
            Columnas { modifier ->
                CampoDeFechaYHora("Inicio", vm.inicioDeLectura, vm::elegirInicioDeLectura, modifier)
                CampoDeFechaYHora("Final", vm.finDeLectura, vm::elegirFinDeLectura, modifier)
            }
            Boton(
                if (vm.guardandoLectura) "Actualizando…" else "Establecer lectura actual", vm::establecerLectura, Modifier.align(Alignment.End),
                habilitado = vm.objetivoId != null && !vm.guardandoLectura && vm.objetivoDisponible,
            )
            if (obras.isEmpty()) Text("No tienes obras de este tipo", color = LocalColores.current.tintaSuave, style = Textos.nota)
            ErrorEnSeccion(vm.errorDeLectura)
        }
    }
}

@Composable
private fun MiProgreso(vm: ClubViewModel, ancha: Boolean) {
    val colores = LocalColores.current
    SelectorConNinguno("Selecciona una lectura", vm.lecturas.map { it.id to vm.etiquetaDeLectura(it) }, vm.lecturaDelProgreso, vm::elegirLecturaDelProgreso)
    Columnas { modifier ->
        CampoDeFormulario(vm.pagina, vm::escribirPagina, "Página actual", modifier, numerico = true)
        CampoDeFormulario(vm.capitulo, vm::escribirCapitulo, "Capítulo actual", modifier)
    }
    Row(
        Modifier.heightIn(min = 48.dp).clickable(role = Role.Checkbox) { vm.alternarCompartir(!vm.compartir) },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(Espacios.e2),
    ) {
        Checkbox(vm.compartir, vm::alternarCompartir, colors = CheckboxDefaults.colors(checkedColor = colores.primario))
        Text("Compartir este progreso con el club", color = colores.tintaSuave, style = Textos.cuerpo.copy(fontSize = rem(0.75), fontWeight = FontWeight.ExtraBold))
    }
    Boton(
        if (vm.guardandoProgreso) "Guardando…" else "Guardar progreso", vm::guardarProgreso,
        habilitado = vm.lecturaDelProgreso != null && !vm.guardandoProgreso,
    )
    ErrorEnSeccion(vm.errorDeProgreso)
}

@Composable
private fun Hitos(vm: ClubViewModel, ancha: Boolean) {
    vm.hitos.forEach { hito ->
        val fecha = hito.fechaOrientativa?.let { " · ${FechasDeClubes.completa(it)}" }.orEmpty()
        FilaDeClub(hito.titulo, EtiquetasDeClubes.tipoDeHito(hito.tipo) + fecha, hito.objetivoTexto)
    }
    if (vm.hitos.isEmpty()) Vacio("Sin hitos")
    if (vm.puedeGestionar) {
        Formulario {
            CampoDeFormulario(vm.tituloDeHito, vm::escribirTituloDeHito, "Título del hito", maximo = 200)
            Columnas { modifier ->
                SelectorDeFormulario(listOf("pagina" to "Página", "capitulo" to "Capítulo", "evento" to "Evento"), vm.tipoDeHito, vm::elegirTipoDeHito, modifier)
                SelectorConNinguno("Sin lectura vinculada", vm.lecturas.map { it.id to vm.etiquetaDeLectura(it) }, vm.lecturaDelHito, vm::elegirLecturaDelHito, modifier)
            }
            Columnas { modifier ->
                CampoDeFormulario(vm.referenciaInicio, vm::escribirReferenciaInicio, "Referencia inicial", modifier, numerico = true)
                CampoDeFormulario(vm.referenciaFin, vm::escribirReferenciaFin, "Referencia final", modifier, numerico = true)
            }
            CampoDeFechaYHora("Fecha orientativa", vm.fechaDelHito, vm::elegirFechaDelHito)
            CampoDeFormulario(vm.objetivoDelHito, vm::escribirObjetivoDelHito, "Objetivo opcional")
            Boton(if (vm.creandoHito) "Creando…" else "Crear hito", vm::crearHito, Modifier.align(Alignment.End), habilitado = vm.tituloDeHito.isNotBlank() && !vm.creandoHito)
            ErrorEnSeccion(vm.errorDeHito)
        }
    }
}

@Composable
private fun Calendario(vm: ClubViewModel, ancha: Boolean) {
    vm.eventos.forEach { evento ->
        val hasta = evento.fechaFin?.let { " · hasta ${FechasDeClubes.completa(it)}" }.orEmpty()
        FilaDeClub(evento.titulo, FechasDeClubes.completa(evento.fechaInicio) + hasta, evento.descripcionMarkdown,
            accion = if (vm.puedeGestionar) ({ BotonDeIcono(Iconos.deleteOutline, "Eliminar evento", { vm.borrarEvento(evento) }, color = LocalColores.current.error) }) else null)
    }
    if (vm.eventos.isEmpty()) Vacio("Sin eventos")
    if (vm.puedeGestionar) {
        Formulario {
            CampoDeFormulario(vm.tituloDeEvento, vm::escribirTituloDeEvento, "Título del evento", maximo = 200)
            Columnas { modifier ->
                CampoDeFechaYHora("Inicio", vm.inicioDeEvento, vm::elegirInicioDeEvento, modifier)
                CampoDeFechaYHora("Final", vm.finDeEvento, vm::elegirFinDeEvento, modifier)
            }
            SelectorConNinguno("Sin hito vinculado", vm.hitos.map { it.id to it.titulo }, vm.hitoDelEvento, vm::elegirHitoDelEvento)
            CampoDeFormulario(vm.descripcionDelEvento, vm::escribirDescripcionDelEvento, "Descripción opcional")
            Boton(
                if (vm.guardandoEvento) "Creando…" else "Añadir evento", vm::crearEvento, Modifier.align(Alignment.End),
                habilitado = vm.tituloDeEvento.isNotBlank() && vm.inicioDeEvento != null && !vm.guardandoEvento,
            )
        }
    }
    ErrorEnSeccion(vm.errorDeCalendario)
}

@Composable
private fun ColumnScope.Publicaciones(vm: ClubViewModel) {
    vm.publicaciones.forEach { publicacion ->
        FilaDeClub(
            publicacion.titulo?.takeIf { it.isNotBlank() } ?: "Publicación",
            "${publicacion.autor.nombre} · ${FechasDeClubes.completa(publicacion.fechaCreacion)}",
            publicacion.contenidoMarkdown ?: "Contenido oculto por spoiler.",
            accion = if (vm.puedeDenunciar(publicacion)) ({
                BotonDeIcono(Iconos.flag, "Denunciar publicación", { vm.denunciarPublicacion(publicacion) }, habilitado = publicacion.id !in vm.denunciandoPublicaciones)
            }) else null,
        )
    }
    if (vm.publicaciones.isEmpty() && !vm.cargandoPublicaciones) Vacio("Sin publicaciones")
    if (vm.siguientesPublicaciones != null) Boton("Cargar más", { vm.cargarPublicaciones() }, variante = VarianteDeBoton.Contorno, habilitado = !vm.cargandoPublicaciones)
    ErrorEnSeccion(vm.errorDePublicaciones)
}

@Composable
private fun ColumnScope.Debates(vm: ClubViewModel, ancha: Boolean) {
    val colores = LocalColores.current
    if (!vm.revelarSpoilers && vm.esMiembro) Boton("Revelar spoilers", vm::revelar, variante = VarianteDeBoton.Contorno)
    vm.debates.forEach { debate ->
        val forma = RoundedCornerShape(Radios.sm)
        Row(
            Modifier.fillMaxWidth().heightIn(min = 64.dp).clip(forma).background(colores.superficie).border(1.dp, colores.contorno, forma)
                .clickable(role = Role.Button) { vm.abrirDebate(debate) }.padding(Espacios.e3),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Espacios.e3),
        ) {
            Column(Modifier.weight(1f)) {
                Text(debate.titulo, color = colores.tinta, style = Textos.filaPrincipal)
                Text("${debate.autor.nombre} · ${FechasDeClubes.completa(debate.fechaCreacion)}", Modifier.padding(top = 3.dp), color = colores.tintaSuave, style = Textos.filaSecundaria, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            if (debate.spoiler.oculto) {
                Text("Spoiler", Modifier.clip(RoundedCornerShape(50)).background(colores.contenedorAtencion).padding(horizontal = Espacios.e2, vertical = Espacios.e1),
                    color = colores.atencion, style = Textos.cuerpo.copy(fontSize = rem(0.65)))
            }
            Icon(painterResource(Iconos.chevronRight), contentDescription = null, tint = colores.tintaSuave)
        }
    }
    if (vm.debates.isEmpty()) Vacio("Sin debates")
    if (vm.esMiembro) {
        Formulario {
            CampoDeFormulario(vm.tituloDeDebate, vm::escribirTituloDeDebate, "Título", maximo = 200)
            CampoDeFormulario(vm.contenidoDeDebate, vm::escribirContenidoDeDebate, "Contenido", lineas = 5, maximo = 20000)
            SelectorConNinguno("Sin lectura vinculada", vm.lecturas.map { it.id to vm.etiquetaDeLectura(it) }, vm.lecturaDelDebate, vm::elegirLecturaDelDebate)
            Columnas { modifier ->
                CampoDeFormulario(vm.spoilerInicio, vm::escribirSpoilerInicio, "Spoiler inicial", modifier, numerico = true)
                CampoDeFormulario(vm.spoilerFin, vm::escribirSpoilerFin, "Spoiler final", modifier, numerico = true)
            }
            Boton(
                if (vm.creandoDebate) "Creando…" else "Crear debate", vm::crearDebate, Modifier.align(Alignment.End),
                habilitado = vm.tituloDeDebate.isNotBlank() && vm.contenidoDeDebate.isNotBlank() && !vm.creandoDebate,
            )
        }
    }
    vm.debateAbierto?.let { detalle ->
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(Radios.sm)).background(colores.superficieContenedor).padding(Espacios.e3),
            verticalArrangement = Arrangement.spacedBy(Espacios.e3),
        ) {
            Text(detalle.debate.titulo, color = colores.tinta, style = Textos.filaPrincipal.copy(fontFamily = Fuentes.display))
            Text(detalle.debate.autor.nombre, color = colores.tintaSuave, style = Textos.cuerpo.copy(fontSize = rem(0.8)))
            Text(detalle.debate.contenidoMarkdown ?: "Contenido oculto por spoiler.", color = colores.tinta, style = Textos.cuerpo)
            detalle.comentarios.forEach { comentario ->
                Column(
                    Modifier.fillMaxWidth().drawBehind { drawLine(colores.contorno, Offset(0f, 0f), Offset(0f, size.height), 3.dp.toPx()) }.padding(start = Espacios.e3),
                ) {
                    Text(comentario.autor.nombre, color = colores.primario, style = Textos.cuerpo.copy(fontSize = rem(0.8), fontWeight = FontWeight.ExtraBold))
                    Text(comentario.contenidoMarkdown ?: "Comentario oculto por spoiler.", color = colores.tinta, style = Textos.cuerpo)
                }
            }
            if (vm.esMiembro) {
                CampoDeFormulario(vm.comentario, vm::escribirComentario, "Responder al debate", lineas = 3, maximo = 4000)
                Boton(if (vm.comentando) "Enviando…" else "Comentar", vm::comentar, Modifier.align(Alignment.End), habilitado = vm.comentario.isNotBlank() && !vm.comentando)
            }
        }
    }
    ErrorEnSeccion(vm.errorDeDebate)
}

@Composable
private fun ColumnScope.Encuestas(vm: ClubViewModel) {
    val colores = LocalColores.current
    vm.encuestas.forEach { encuesta ->
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(Radios.sm)).background(colores.superficieContenedor).padding(Espacios.e3),
            verticalArrangement = Arrangement.spacedBy(Espacios.e3),
        ) {
            Text(encuesta.pregunta, color = colores.tinta, style = Textos.filaPrincipal)
            Text("${if (encuesta.cerrada) "Cerrada" else "Cierra"} · ${FechasDeClubes.completa(encuesta.fechaCierre)}", color = colores.tintaSuave, style = Textos.cuerpo.copy(fontSize = rem(0.8)))
            encuesta.opciones.forEach { opcion ->
                val elegida = encuesta.miVotoId == opcion.id
                val forma = RoundedCornerShape(Radios.sm)
                val habilitada = !encuesta.cerrada && encuesta.id !in vm.votando && vm.esMiembro
                Row(
                    Modifier.fillMaxWidth().heightIn(min = 48.dp).clip(forma)
                        .background(if (elegida) colores.contenedorPrimario else colores.superficie)
                        .border(1.dp, if (elegida) colores.primario else colores.contorno, forma)
                        .clickable(enabled = habilitada, role = Role.RadioButton) { vm.votar(encuesta, opcion.id) }
                        .padding(Espacios.e3),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(Espacios.e2),
                ) {
                    Text(opcion.texto, Modifier.weight(1f), color = colores.tinta, style = Textos.cuerpo)
                    opcion.totalVotos?.let { Text(EtiquetasDeClubes.votos(it), color = colores.tinta, style = Textos.filaPrincipal) }
                }
            }
        }
    }
    if (vm.encuestas.isEmpty()) Vacio("Sin encuestas")
    if (vm.puedeGestionar) {
        Formulario {
            CampoDeFormulario(vm.pregunta, vm::escribirPregunta, "Pregunta", maximo = 500)
            CampoDeFormulario(vm.opciones, vm::escribirOpciones, "Una opción por línea (2–10)", lineas = 4)
            CampoDeFechaYHora("Fecha de cierre", vm.cierre, vm::elegirCierre)
            Boton(
                if (vm.creandoEncuesta) "Creando…" else "Crear encuesta", vm::crearEncuesta, Modifier.align(Alignment.End),
                habilitado = vm.pregunta.isNotBlank() && vm.cierre != null && !vm.creandoEncuesta,
            )
        }
    }
    ErrorEnSeccion(vm.errorDeEncuesta)
}

@Composable
private fun ColumnScope.Miembros(vm: ClubViewModel, club: DetalleDeClub, ancha: Boolean) {
    val colores = LocalColores.current
    if (vm.puedeInvitar) {
        FilaConBoton { modifier ->
            CampoDeFormulario(vm.busquedaDePersonas, vm::escribirBusquedaDePersonas, "Buscar una persona de Yosiftware", modifier, maximo = 60, alEnviar = vm::buscarPersonas)
            Boton(if (vm.buscandoPersonas) "Buscando…" else "Buscar", vm::buscarPersonas, habilitado = !vm.buscandoPersonas)
        }
        if (vm.puedeElegirRol) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Espacios.e2)) {
                Text("Invitar como", color = colores.tintaSuave, style = Textos.cuerpo.copy(fontSize = rem(0.75), fontWeight = FontWeight.ExtraBold))
                Box(Modifier.weight(1f)) {
                    SelectorDeFormulario(listOf("miembro" to "Miembro", "moderacion" to "Moderación"), vm.rolDeInvitacion, vm::elegirRolDeInvitacion)
                }
            }
        }
        vm.personas.forEach { persona ->
            val clave = "cuenta:${persona.id}"
            // La miniatura de la librería ya es una dirección completa de la API de la plataforma.
            FilaDePersona(persona.visible, "@${persona.alias}", persona.avatar?.miniatura) {
                Boton(if (clave in vm.invitando) "Enviando…" else "Invitar", { vm.invitarPersona(persona) }, variante = VarianteDeBoton.Tonal, habilitado = clave !in vm.invitando)
            }
        }
        if (vm.personasBuscadas && !vm.buscandoPersonas && vm.personas.isEmpty()) Vacio("Sin coincidencias")
        FilaConBoton { modifier ->
            CampoDeFormulario(vm.correo, vm::escribirCorreo, "O invita a un correo", modifier, correo = true, maximo = 254, alEnviar = vm::invitarCorreo)
            Boton("Invitar", vm::invitarCorreo, variante = VarianteDeBoton.Tonal, habilitado = vm.invitando.isEmpty())
        }
        if (vm.invitacionesEnviadas.isNotEmpty()) {
            BloqueDePendientes("Invitaciones pendientes") {
                vm.invitacionesEnviadas.forEach { invitacion ->
                    Pendiente(vm.destinoDe(invitacion), invitacion.caduca.takeIf(String::isNotBlank)?.let { "Caduca el ${FechasDeClubes.dia(it)}" }) {
                        Boton("Retirar", { vm.retirarInvitacion(invitacion) }, variante = VarianteDeBoton.Contorno, habilitado = invitacion.id !in vm.retirandoInvitaciones)
                    }
                }
            }
        }
    }
    if (vm.solicitudes.isNotEmpty()) {
        BloqueDePendientes("Solicitudes pendientes") {
            vm.solicitudes.forEach { solicitud ->
                val ocupada = solicitud.id in vm.resolviendoSolicitudes
                Pendiente(solicitud.visible, solicitud.mensaje) {
                    Boton("Aprobar", { vm.resolverSolicitud(solicitud, aprobar = true) }, variante = VarianteDeBoton.Tonal, habilitado = !ocupada)
                    Boton("Rechazar", { vm.resolverSolicitud(solicitud, aprobar = false) }, variante = VarianteDeBoton.Contorno, habilitado = !ocupada)
                }
            }
        }
    }
    ErrorEnSeccion(vm.errorDeMiembros)
    club.miembros.forEach { miembro ->
        FilaDePersona(miembro.nombre, EtiquetasDeClubes.rol(miembro.rol), null) {
            if (vm.esPropietario && miembro.rol != "propietario") {
                val ocupado = miembro.id in vm.enCursoMiembros
                BotonDeIcono(
                    if (miembro.rol == "moderador") Iconos.person else Iconos.adminPanelSettings,
                    if (miembro.rol == "moderador") "Quitar moderación" else "Hacer moderador",
                    { vm.cambiarRol(miembro) }, habilitado = !ocupado,
                )
                BotonDeIcono(Iconos.personRemove, "Expulsar", { vm.expulsar(miembro) }, color = colores.error, habilitado = !ocupado)
            }
        }
    }
    if (club.miembros.isEmpty()) Vacio("Sin miembros")
    // Lo que no tiene vuelta atrás, al final de la sección.
    if (vm.esMiembro && !vm.esPropietario) Boton(if (vm.saliendo) "Saliendo…" else "Abandonar club", vm::salir, variante = VarianteDeBoton.Peligro, habilitado = !vm.saliendo)
    if (vm.esPropietario) Boton(if (vm.eliminando) "Eliminando…" else "Eliminar club", vm::eliminar, variante = VarianteDeBoton.Peligro, habilitado = !vm.eliminando)
}

/**
 * `.m-club-invite`: el campo y su botón, siempre en una fila (también en el móvil: petición del propietario,
 * 06/11/2026, que no se gaste una línea por botón).
 */
@Composable
private fun FilaConBoton(contenido: @Composable (Modifier) -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Espacios.e2)) {
        contenido(Modifier.weight(1f))
    }
}

/** Una persona en `.m-list-item`, con su foto o su inicial (no el icono de persona), y sus acciones. */
@Composable
private fun FilaDePersona(nombre: String, apoyo: String, avatar: String?, acciones: @Composable RowScope.() -> Unit) {
    FilaDeLista(
        nombre, Modifier.fillMaxWidth(), secundario = apoyo,
        inicio = { Avatar(42.dp, url = avatar, nombre = nombre, conBorde = false) },
        borde = true, lineasDelTitulo = 1, alFinal = acciones,
    )
}

/** `.m-club-requests`: el bloque con su título y sus filas. */
@Composable
private fun BloqueDePendientes(titulo: String, contenido: @Composable ColumnScope.() -> Unit) {
    val colores = LocalColores.current
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(Radios.sm)).background(colores.superficieContenedor).padding(Espacios.e3),
        verticalArrangement = Arrangement.spacedBy(Espacios.e3),
    ) {
        Text(titulo, color = colores.tinta, style = Textos.cuerpo.copy(fontFamily = Fuentes.display, fontWeight = FontWeight.SemiBold))
        contenido()
    }
}

@Composable
private fun Pendiente(titulo: String, pequena: String?, botones: @Composable RowScope.() -> Unit) {
    val colores = LocalColores.current
    val texto: @Composable (Modifier) -> Unit = { modifier ->
        Column(modifier) {
            Text(titulo, color = colores.tinta, style = Textos.filaPrincipal)
            if (!pequena.isNullOrEmpty()) Text(pequena, Modifier.padding(top = 3.dp), color = colores.tintaSuave, style = Textos.filaSecundaria)
        }
    }
    // El nombre y sus botones a la derecha, también en el móvil (petición del propietario, 06/11/2026).
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Espacios.e3)) {
        texto(Modifier.weight(1f))
        Row(horizontalArrangement = Arrangement.spacedBy(Espacios.e1), content = botones)
    }
}

// --- Diálogos. ---

/**
 * El `window.prompt` de la denuncia, como diálogo: solo el campo «Motivo de la denuncia» y su contador, que ya dice el
 * máximo de 1000 caracteres; sin título, que repetiría el «Denunciar» que lo abre (estilos pendientes, D3a).
 */
@Composable
private fun DialogoDeDenuncia(vm: ClubViewModel) {
    val colores = LocalColores.current
    var motivo by rememberSaveable { mutableStateOf("") }
    DialogoModal(alCerrar = vm::cancelarDenuncia) {
        Text("Motivo de la denuncia", color = colores.tintaSuave, style = Textos.rotulo)
        CampoDeFormulario(
            motivo, { motivo = it }, "",
            Modifier.padding(top = Espacios.e2).semantics { contentDescription = "Motivo de la denuncia" },
            lineas = 4, maximo = 1000,
        )
        Text("${motivo.length} / 1000", Modifier.fillMaxWidth().padding(top = Espacios.e1), color = colores.tintaSuave, style = Textos.cuerpo.copy(fontSize = rem(0.8)), textAlign = TextAlign.End)
        BotonesDeDialogo("Enviar", { vm.enviarDenuncia(motivo) }, vm::cancelarDenuncia, habilitado = motivo.isNotBlank())
    }
}

/**
 * La solicitud de acceso a un club cerrado (`.m-club-request-dialog`). TODO(clon): en la web es una hoja inferior sobre
 * toda la pantalla; aquí, un diálogo, porque la hoja del shell no cubre la pantalla desde dentro de Comunidad.
 */
@Composable
private fun DialogoDeSolicitud(vm: ClubViewModel) {
    val colores = LocalColores.current
    DialogoModal(alCerrar = vm::cerrarHojaDeSolicitud) {
        TextoTitulo("Solicitar acceso")
        CampoDeFormulario(vm.mensajeDeSolicitud, vm::escribirMensajeDeSolicitud, "Mensaje opcional", Modifier.padding(top = Espacios.e3), lineas = 5, maximo = 500)
        Text("${vm.mensajeDeSolicitud.length} / 500", Modifier.fillMaxWidth().padding(top = Espacios.e1), color = colores.tintaSuave, style = Textos.cuerpo.copy(fontSize = rem(0.8)), textAlign = TextAlign.End)
        BotonesDeDialogo(if (vm.uniendose) "Enviando…" else "Enviar solicitud", vm::enviarSolicitud, vm::cerrarHojaDeSolicitud, habilitado = !vm.uniendose, arriba = Espacios.e3)
    }
}
