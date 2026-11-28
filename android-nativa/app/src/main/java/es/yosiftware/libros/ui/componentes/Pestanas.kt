package es.yosiftware.libros.ui.componentes

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import es.yosiftware.libros.ui.tema.Alturas
import es.yosiftware.libros.ui.tema.Iconos
import es.yosiftware.libros.ui.tema.LocalColores
import es.yosiftware.libros.ui.tema.Textos
import es.yosiftware.libros.ui.tema.rem

/**
 * La insignia de no leídos (`em`), la misma en toda la app (estilos pendientes, A3a): la píldora del primario, de 24 dp
 * de ancho como mínimo y unos 20 de alto, con el número a .65 rem; «99+» desde 100. Su nombre accesible lo pone quien
 * la usa: la pestaña o el acceso que la lleva, o la propia insignia («3 sin leer»).
 */
@Composable
fun Insignia(numero: Int, modifier: Modifier = Modifier) {
    val colores = LocalColores.current
    Text(
        if (numero > 99) "99+" else "$numero",
        modifier.widthIn(min = 24.dp).clip(RoundedCornerShape(50)).background(colores.primario).padding(5.dp),
        color = colores.sobrePrimario,
        style = Textos.cuerpo.copy(fontSize = rem(0.65), fontWeight = FontWeight.Bold, lineHeight = rem(0.65)),
        textAlign = TextAlign.Center,
    )
}

/**
 * Una pestaña con la palabra, sin icono (ronda 1 de interfaz). La activa, en el contenedor primario; las demás, en la
 * tinta suave; la desactivada, a .45. Dos medidas:
 * - la píldora de 40 dp de `.tab`, sin fondo ni contorno: las secciones de Comunidad y las de Preferencias;
 * - con [enCaja], la píldora de filtro (estilos pendientes, A2a): 36 dp pintados con el texto de las fichas (.78 rem de
 *   700), las no elegidas sobre la superficie con su contorno. Se toca en 44 dp de alto sin separar más las píldoras:
 *   los filtros de Avisos y de Mensajes y las pestañas de Clubes.
 *
 * Con [simbolo], el del ecosistema delante (lo que se abre en la web social); con [insignia], el número detrás.
 * [descripcion] es su nombre accesible si la palabra sola no lo dice todo («Personas, en la web social»).
 */
@Composable
fun PestanaDePalabra(
    etiqueta: String,
    activa: Boolean,
    alPulsar: () -> Unit,
    modifier: Modifier = Modifier,
    habilitada: Boolean = true,
    insignia: Int = 0,
    simbolo: Boolean = false,
    enCaja: Boolean = false,
    descripcion: String? = null,
) {
    val colores = LocalColores.current
    val forma = RoundedCornerShape(50)
    val tinta = if (activa) colores.sobreContenedorPrimario else colores.tintaSuave
    val interaccion = remember { MutableInteractionSource() }
    // La zona que se toca (toda la pestaña o, en caja, sus 44 dp) y, dentro, la píldora que se pinta, con la onda.
    val pulsable = Modifier.alpha(if (habilitada) 1f else 0.45f)
        .clickable(interaccion, indication = null, enabled = habilitada, role = Role.Tab, onClick = alPulsar)
        .semantics {
            selected = activa
            if (descripcion != null) contentDescription = descripcion
        }
    val pildora: @Composable (Modifier) -> Unit = { m ->
        Row(
            m.heightIn(min = if (enCaja) 36.dp else 40.dp).clip(forma)
                .background(if (activa) colores.contenedorPrimario else if (enCaja) colores.superficie else Color.Transparent)
                .then(if (enCaja && !activa) Modifier.border(1.dp, colores.contorno, forma) else Modifier)
                .indication(interaccion, ripple(color = tinta))
                .padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (simbolo) Icon(painterResource(Iconos.simboloYosiftware), contentDescription = null, tint = tinta, modifier = Modifier.size(15.dp))
            Text(
                etiqueta,
                if (descripcion != null) Modifier.clearAndSetSemantics {} else Modifier,
                color = tinta,
                style = if (enCaja) Textos.chip else Textos.cuerpo.copy(fontSize = rem(0.84), fontWeight = FontWeight.SemiBold),
                maxLines = 1,
            )
            if (insignia > 0) Insignia(insignia, if (descripcion != null) Modifier.clearAndSetSemantics {} else Modifier)
        }
    }
    if (enCaja) {
        Box(modifier.then(pulsable).heightIn(min = Alturas.tactilMinimo), contentAlignment = Alignment.Center) { pildora(Modifier) }
    } else {
        pildora(modifier.then(pulsable))
    }
}
