package es.yosiftware.libros.ui.componentes

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import es.yosiftware.libros.ui.tema.LocalColores
import es.yosiftware.libros.ui.tema.Radios
import es.yosiftware.libros.ui.tema.Textos

/** Lo que es cada opción de un [Segmentado] para el lector de pantalla. */
enum class PapelDeSegmentado(internal val rol: Role) {
    /** Cambia lo que se ve debajo: Personal y General de Estadísticas. */
    Pestana(Role.Tab),

    /** Elige un valor: «Organizar por», el tipo del catálogo o el sexo de una ficha. */
    Opcion(Role.RadioButton),
}

/**
 * El `.seg` del lienzo de la ronda 1 (estilos pendientes, A1a): la píldora de la superficie contenedora con 4 dp de
 * margen y las opciones a partes iguales, de 40 dp (48 en total, lo que miden los campos). La elegida, en el contenedor
 * primario; las demás, en la tinta suave; el texto, de 13 sp y 700 en una línea.
 *
 * Es un grupo de opciones accesible: [nombre] es su nombre (no se pinta) y cada opción dice si está elegida, con el
 * [papel] de pestaña o de opción.
 */
@Composable
fun <T> Segmentado(
    nombre: String,
    opciones: List<Pair<T, String>>,
    elegida: T?,
    alElegir: (T) -> Unit,
    modifier: Modifier = Modifier,
    papel: PapelDeSegmentado = PapelDeSegmentado.Opcion,
) {
    val colores = LocalColores.current
    Row(
        modifier.fillMaxWidth().clip(Radios.pildora).background(colores.superficieContenedor).padding(4.dp)
            .selectableGroup().semantics { contentDescription = nombre },
    ) {
        opciones.forEach { (valor, texto) ->
            val activa = valor == elegida
            Box(
                Modifier.weight(1f).heightIn(min = 40.dp).clip(Radios.pildora)
                    .background(if (activa) colores.contenedorPrimario else Color.Transparent)
                    .selectable(selected = activa, role = papel.rol) { alElegir(valor) }
                    .padding(horizontal = 6.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    texto,
                    style = Textos.cuerpo.copy(
                        fontSize = 13.sp, fontWeight = FontWeight.Bold, lineHeight = 1.em,
                        color = if (activa) colores.sobreContenedorPrimario else colores.tintaSuave,
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}
