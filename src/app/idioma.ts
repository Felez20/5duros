/**
 * Catalán (F10.2, RNF8). La app se escribe en castellano y, si se elige
 * catalán, esta capa traduce lo que se ve en pantalla: textos, rótulos de
 * accesibilidad y marcadores de los campos. Lo que escribe el usuario en los
 * campos no se toca. Para añadir un texto: una línea en CA (o un patrón).
 */

type Idioma = 'es' | 'ca';

const CA: Record<string, string> = {
  // Navegación y comunes
  'Apuntar': 'Apuntar', 'Ver': 'Veure', 'Informes': 'Informes', 'Ajustes': 'Ajustos', '+ Apuntar': '+ Apuntar',
  'Gasto': 'Despesa', 'Crédito': 'Crèdit', 'Ingreso': 'Ingrés', 'Día': 'Dia', 'Semana': 'Setmana', 'Mes': 'Mes', 'Año': 'Any',
  'Hoy': 'Avui', 'Cerrar': 'Tancar', 'Cancelar': 'Cancel·lar', 'Guardar': 'Desar', 'Guardar cambios': 'Desar els canvis', 'Guardado ✓': 'Desat ✓',
  'Atrás': 'Enrere', 'Siguiente': 'Següent', 'Anterior': 'Anterior', 'Abrir': 'Obrir', 'Añadir': 'Afegir', 'Renombrar': 'Canviar el nom',
  'Sí': 'Sí', 'No': 'No', 'Casi': 'Gairebé', 'En parte': 'En part', 'Todo': 'Tot', 'Total': 'Total', 'OK': "D'acord", 'Con': 'Amb', 'Hay': 'Hi ha',
  'Concepto': 'Concepte', 'Conceptos': 'Conceptes', 'Importe': 'Import', 'Importe (€)': 'Import (€)', 'Importe en euros': 'Import en euros',
  'Fecha': 'Data', 'Descripción': 'Descripció', 'Descripción (opcional)': 'Descripció (opcional)', 'Disponible': 'Disponible', '+ Descripción': '+ Descripció', 'Categoría': 'Categoria', 'Detalle': 'Detall',
  'Queda': 'Queda', 'Quedan': 'Queden', 'Gastado': 'Gastat', 'Sin gastos': 'Sense despeses', 'Ahorro': 'Estalvi', 'Hucha': 'Guardiola',
  'pendiente': 'pendent', 'Presupuesto pendiente': 'Pressupost pendent', 'Mes Kakebo': 'Mes Kakebo', 'nunca': 'mai', 'hace un momento': 'fa un moment',
  'Día anterior': 'Dia anterior', 'Día siguiente': 'Dia següent', 'Año anterior': 'Any anterior', 'Año siguiente': 'Any següent',
  'Qué apuntar': 'Què apuntar', 'Periodo': 'Període', 'Sección': 'Secció', 'Secciones': 'Seccions', 'Pasos': 'Passos', 'Destino': 'Destinació', 'Plazo': 'Termini',

  // Categorías y conceptos iniciales
  'Supervivencia': 'Supervivència', 'Ocio y vicio': 'Oci i vici', 'Cultura': 'Cultura', 'Extras': 'Extres', 'Gastos fijos': 'Despeses fixes',
  'Alimentación': 'Alimentació', 'Transporte': 'Transport', 'Farmacia': 'Farmàcia', 'Higiene': 'Higiene', 'Ropa': 'Roba',
  'Bares': 'Bars', 'Restaurantes': 'Restaurants', 'Caprichos': 'Capricis', 'Salidas': 'Sortides',
  'Libros': 'Llibres', 'Música y cine': 'Música i cinema', 'Espectáculos': 'Espectacles', 'Formación': 'Formació',
  'Regalos': 'Regals', 'Hogar': 'Llar', 'Reparaciones': 'Reparacions', 'Imprevistos': 'Imprevists',
  'Alquiler o hipoteca': 'Lloguer o hipoteca', 'Luz': 'Llum', 'Agua': 'Aigua', 'Gas': 'Gas', 'Teléfono e Internet': 'Telèfon i Internet',
  'Seguros': 'Assegurances', 'Suscripciones': 'Subscripcions', 'Créditos y deudas': 'Crèdits i deutes',
  'Cargo de tarjeta': 'Càrrec de targeta', 'Diferencia de factura': 'Diferència de factura', 'Imprevistos previstos': 'Imprevists previstos',

  // Apuntar
  'Monedero de la semana': 'Moneder de la setmana', 'Más conceptos…': 'Més conceptes…', 'Ocultar teclado ⌄': 'Amagar el teclat ⌄',
  'Elige un concepto': 'Tria un concepte', 'Concepto nuevo': 'Concepte nou', 'Crear y elegir': 'Crear i triar', 'Conceptos ocultos': 'Conceptes amagats',
  'Apuntar compra a crédito': 'Apuntar compra a crèdit', 'Apuntar ingreso': 'Apuntar ingrés', 'Tarjeta': 'Targeta', 'Fecha de compra': 'Data de compra',
  'Día del cargo': 'Dia del càrrec', 'Intereses (si los hay)': 'Interessos (si n’hi ha)', 'Para el mes siguiente': 'Per al mes següent',
  'A la hucha': 'A la guardiola', 'Directo al ahorro': "Directe a l'estalvi", 'Ingreso apuntado ✓': 'Ingrés apuntat ✓',
  'Compra apuntada ✓ La verás en Ver › Mes hasta que decidas cómo pagarla.': 'Compra apuntada ✓ La veuràs a Veure › Mes fins que decideixis com la pagues.',
  'Compra con tarjeta de crédito: no resta del monedero hasta que decidas si la pagas como gasto del mes o como gasto fijo del mes del cargo.':
    'Compra amb targeta de crèdit: no resta del moneder fins que decideixis si la pagues com a despesa del mes o com a despesa fixa del mes del càrrec.',
  'Un ingreso que no esperabas (un regalo, una devolución…). No cambia el presupuesto de este mes: decide adónde va.':
    "Un ingrés que no esperaves (un regal, una devolució…). No canvia el pressupost d'aquest mes: decideix on va.",
  'Por ejemplo: lavadora': 'Per exemple: rentadora', 'Por ejemplo: Visa': 'Per exemple: Visa', 'Por ejemplo: devolución de Hacienda': "Per exemple: devolució d'Hisenda",
  'Borrar gasto': 'Esborrar la despesa', '¿Borrar este gasto?': 'Vols esborrar aquesta despesa?', 'Sí, borrar': 'Sí, esborra',
  'Toca un gasto para corregirlo o borrarlo.': 'Toca una despesa per corregir-la o esborrar-la.',

  // Ver
  'Gastado esta semana': 'Gastat aquesta setmana', 'No hay gastos este día.': 'No hi ha despeses aquest dia.', 'Total del día': 'Total del dia',
  'Por día (toca para ver los gastos)': 'Per dia (toca per veure les despeses)', 'Toca una celda para ver sus gastos. La columna de hoy va resaltada.':
    "Toca una cel·la per veure'n les despeses. La columna d'avui va ressaltada.", 'Presupuesto del mes pendiente: prepáralo en Ver › Mes.': 'Pressupost del mes pendent: prepara’l a Veure › Mes.',
  'Semana · gastado · monedero al empezar': 'Setmana · gastat · moneder en començar',
  '① Ingresos': '① Ingressos', '② Gastos fijos': '② Despeses fixes', '③ Ahorro previsto': '③ Estalvi previst', '③ Ahorro previo': '③ Estalvi previ',
  '④ Disponible': '④ Disponible', '④ Disponible para el mes': '④ Disponible per al mes', '⑤ Gastado': '⑤ Gastat', '④ Disponible · ⑤ Gastado': '④ Disponible · ⑤ Gastat',
  'Disponible para el mes': 'Disponible per al mes', 'Ingresos y gastos fijos': 'Ingressos i despeses fixes', 'Arrastre del mes anterior': 'Romanent del mes anterior',
  'Este mes aún no está preparado.': 'Aquest mes encara no està preparat.', 'Mes en preparación.': 'Mes en preparació.', 'Seguir preparando': 'Continuar preparant',
  'Gastos apuntados: sí. Monedero: pendiente hasta confirmar.': 'Despeses apuntades: sí. Moneder: pendent fins a confirmar.',
  'El mes ha terminado.': 'El mes ha acabat.', 'Modo de prueba: puedes cerrar el mes antes de que acabe.': 'Mode de prova: pots tancar el mes abans que acabi.',
  'Mes cerrado y bloqueado': 'Mes tancat i bloquejat', 'Saldo final': 'Saldo final', 'Ahorro del mes': 'Estalvi del mes',
  'Solo se prepara el mes en curso o el siguiente.': 'Només es prepara el mes en curs o el següent.',
  'Objetivos y promesas': 'Objectius i promeses', 'Objetivo': 'Objectiu', 'Promesa': 'Promesa', 'Objetivos': 'Objectius', 'Promesas': 'Promeses',
  'Tarjeta de crédito': 'Targeta de crèdit', 'Sin compras. Se apuntan en Apuntar › Crédito y no restan del monedero hasta el cargo.':
    'Sense compres. S’apunten a Apuntar › Crèdit i no resten del moneder fins al càrrec.',
  'Hoy toca el cargo. ¿Cómo lo apuntas?': 'Avui toca el càrrec. Com l’apuntes?', 'Gasto de hoy (Extras)': "Despesa d'avui (Extres)", 'Gasto fijo del mes siguiente': 'Despesa fixa del mes següent',
  'Factura real': 'Factura real', 'Cambiar': 'Canviar', 'Coincide con lo estimado.': 'Coincideix amb l’estimat.', 'Es menor:': 'És menor:',
  'Es mayor: se apuntará sola una «Diferencia de factura» de': 'És major: s’apuntarà sola una «Diferència de factura» de',
  'Separada del ahorro. Lo que saques suma al ④ de este mes.': "Separada de l'estalvi. El que en treguis suma al ④ d'aquest mes.",
  'Sacar al presupuesto': 'Treure al pressupost', 'Sacar': 'Treure', 'Sacado de la hucha': 'Tret de la guardiola',
  'Notas': 'Notes', 'Marcar día': 'Marcar el dia', 'Es una tarea (con casilla)': 'És una tasca (amb casella)', 'Nota o tarea': 'Nota o tasca',
  'Festivo': 'Festiu', 'Vacaciones': 'Vacances', 'Celebración': 'Celebració',
  '● festivo · ▲ vacaciones · ★ celebración. Toca un día para marcarlo.': '● festiu · ▲ vacances · ★ celebració. Toca un dia per marcar-lo.',

  // Preparar
  'Preparar el mes': 'Preparar el mes', 'Ingresos': 'Ingressos', 'Opción de ahorro': "Opció d'estalvi", 'Confirmar': 'Confirmar',
  'Todo se guarda al momento: puedes cerrar y seguir luego.': 'Tot es desa al moment: pots tancar i continuar després.',
  '① Lo que cobras este mes (nómina, extras…). Viene copiado del mes anterior: revisa y cambia lo que haga falta.':
    "① El que cobres aquest mes (nòmina, extres…). Ve copiat del mes anterior: revisa i canvia el que calgui.",
  '① Total ingresos': '① Total ingressos', '② Total gastos fijos': '② Total despeses fixes',
  '② Pagos fijos del mes. Marca «estimado» los que varían (luz, agua…): cuando llegue la factura podrás poner el importe real. Toca uno para cambiarlo.':
    "② Pagaments fixos del mes. Marca «estimat» els que varien (llum, aigua…): quan arribi la factura podràs posar l'import real. Toca'n un per canviar-lo.",
  'Año Nuevo': "Cap d'Any", 'Reyes': 'Reis', 'Viernes Santo': 'Divendres Sant', 'Lunes de Pascua': 'Dilluns de Pasqua',
  'Fiesta del Trabajo': 'Festa del Treball', 'Segunda Pascua': 'Segona Pasqua', 'Sant Joan': 'Sant Joan', 'Asunción': "L'Assumpció",
  'Diada Nacional de Cataluña': 'Diada Nacional de Catalunya', 'La Mercè': 'La Mercè', 'Fiesta Nacional de España': "Festa Nacional d'Espanya",
  'Todos los Santos': 'Tots Sants', 'Día de la Constitución': 'Dia de la Constitució', 'Inmaculada': 'La Puríssima', 'Navidad': 'Nadal', 'Sant Esteve': 'Sant Esteve',
  '· Barcelona': '· Barcelona', '· previsto': '· previst',
  'Mensual': 'Mensual', 'Cada 2 meses': 'Cada 2 mesos', 'Media de las 3 últimas facturas': 'Mitjana de les 3 últimes factures',
  'Media del mismo mes (últimos 3 años)': 'Mitjana del mateix mes (últims 3 anys)', 'Cada cuánto llega la factura': 'Cada quant arriba la factura',
  'Importe propuesto el próximo mes': 'Import proposat el mes vinent',
  'Aparecerá sola cada 2 meses, con el importe propuesto. Siempre puedes cambiarlo al preparar el mes.': 'Apareixerà sola cada 2 mesos, amb l\'import proposat. Sempre el pots canviar en preparar el mes.',
  'Aparecerá sola cada mes, con el importe propuesto. Siempre puedes cambiarlo al preparar el mes.': 'Apareixerà sola cada mes, amb l\'import proposat. Sempre el pots canviar en preparar el mes.',
  '· estimado · cada 2 meses': '· estimat · cada 2 mesos', '· estimado · media del mismo mes': '· estimat · mitjana del mateix mes',
  '· estimado · cada 2 meses · media del mismo mes': '· estimat · cada 2 mesos · mitjana del mateix mes',
  'Importe estimado (varía cada mes)': 'Import estimat (varia cada mes)', '· estimado': '· estimat',
  '¿Falta un concepto? Añádelo en Ajustes › Conceptos › Gastos fijos.': 'Hi falta un concepte? Afegeix-lo a Ajustos › Conceptes › Despeses fixes.',
  'Ahorras lo que sobre al final del mes.': 'Estalvies el que sobri al final del mes.',
  'Apartas un ahorro ③ al empezar; el resto es tu presupuesto.': 'Aparties un estalvi ③ en començar; la resta és el teu pressupost.',
  'Fijas cuánto prevés gastar por semana; la app calcula el ahorro previsto.': "Fixes quant preveus gastar per setmana; l'app calcula l'estalvi previst.",
  'Gasto previsto por semana': 'Despesa prevista per setmana', 'Monedero del mes:': 'Moneder del mes:', '· ③ ahorro previsto:': '· ③ estalvi previst:',
  '③ no puede superar ① − ②.': '③ no pot superar ① − ②.',
  'Opcional. Hasta tres de cada. Al cerrar el mes te preguntará si los cumpliste.': "Opcional. Fins a tres de cada. En tancar el mes et preguntarà si els has complert.",
  'Por ejemplo: llevar comida de casa 3 días': 'Per exemple: portar menjar de casa 3 dies', 'Por ejemplo: no pedir comida a domicilio': 'Per exemple: no demanar menjar a domicili',
  'Tus metas del año:': "Les teves metes de l'any:", 'Confirmar y abrir el mes': 'Confirmar i obrir el mes',

  // Cerrar
  'Resumen': 'Resum', 'Destino del saldo': 'Destinació del saldo', 'Evaluación': 'Avaluació', 'Al ahorro': "A l'estalvi", 'Al mes siguiente': 'Al mes següent',
  'Restar del mes siguiente': 'Restar del mes següent', 'Cubrir con ahorro': 'Cobrir amb estalvi', 'Solo anotarlo': 'Només anotar-ho',
  'El saldo es exactamente 0: no hay nada que repartir.': 'El saldo és exactament 0: no hi ha res a repartir.',
  'Te sobran': 'Et sobren', 'Te faltan': 'Et falten', '. Repártelos como quieras; la suma debe ser exacta.': '. Reparteix-los com vulguis; la suma ha de ser exacta.',
  '. Decide cómo cubrirlos.': '. Decideix com cobrir-los.', 'Reparto correcto': 'Repartiment correcte', 'Falta por repartir': 'Falta per repartir',
  'Ahorro del mes resultante': "Estalvi del mes resultant", 'Datos de apoyo: gastaste': 'Dades de suport: vas gastar',
  '¿Has alcanzado tus objetivos?': 'Has assolit els teus objectius?', '¿Has cumplido tus promesas?': 'Has complert les teves promeses?',
  'Reflexión (libre)': 'Reflexió (lliure)', '¿Qué ha ido bien? ¿Qué cambiarías el mes que viene?': 'Què ha anat bé? Què canviaries el mes que ve?',
  'El reparto no suma exactamente el saldo. Vuelve al paso 2.': 'El repartiment no suma exactament el saldo. Torna al pas 2.',
  'Al confirmar, el mes queda cerrado y bloqueado. Un error descubierto después se corrige con un apunte en el mes en curso.':
    "En confirmar, el mes queda tancat i bloquejat. Un error descobert després es corregeix amb un apunt al mes en curs.",

  // Año e informes
  'Metas del año': "Metes de l'any", 'A corto plazo': 'A curt termini', 'A medio plazo': 'A mitjà termini', 'Corto plazo': 'Curt termini', 'Medio plazo': 'Mitjà termini',
  'Se muestran al preparar cada mes. Márcalas cuando las consigas.': 'Es mostren en preparar cada mes. Marca-les quan les aconsegueixis.',
  'Por ejemplo: fondo para el verano': "Per exemple: fons per a l'estiu", 'Nueva meta': 'Meta nova', 'Tu nombre': 'El teu nom', 'Tu nombre para firmar': 'El teu nom per signar', 'Firmar': 'Signar',
  'Apuntaré cada gasto, también los pequeños.': 'Apuntaré cada despesa, també les petites.',
  'Antes de comprar, me preguntaré si lo necesito o solo lo quiero.': "Abans de comprar, em preguntaré si ho necessito o només ho vull.",
  'Cada mes apartaré algo para mí, aunque sea poco.': 'Cada mes apartaré alguna cosa per a mi, encara que sigui poc.',
  'Revisaré mis cuentas cada semana, con calma y sin culpa.': 'Revisaré els meus comptes cada setmana, amb calma i sense culpa.',
  'Cerraré cada mes mirando qué ha ido bien y qué puedo mejorar.': 'Tancaré cada mes mirant què ha anat bé i què puc millorar.',
  'Mi dinero está al servicio de lo que de verdad me importa.': "Els meus diners estan al servei del que de debò m'importa.",
  'Previsión de imprevistos': "Previsió d'imprevists", 'Total previsto': 'Total previst', 'Mes a mes': 'Mes a mes',
  'Gastos excepcionales que ya ves venir (seguro del coche, dentista…). Entran solos en los gastos fijos al preparar su mes.':
    "Despeses excepcionals que ja veus venir (assegurança del cotxe, dentista…). Entren soles a les despeses fixes en preparar el seu mes.",
  'Vigilados': 'Vigilats', 'Historial': 'Historial', 'Exportar': 'Exportar', 'Ahorro acumulado': 'Estalvi acumulat', 'Saldo de hoy': "Saldo d'avui",
  'Gasto del año': "Despesa de l'any", 'Suma de las cuatro categorías': 'Suma de les quatre categories', 'Gasto por categoría': 'Despesa per categoria',
  'Aún no hay gastos este año.': 'Encara no hi ha despeses aquest any.', 'Tabla del año': "Taula de l'any", 'Toca un mes para ver las cifras.': 'Toca un mes per veure les xifres.',
  '① Ingresos y ② gastos fijos': '① Ingressos i ② despeses fixes', '④ Disponible y ⑤ gastado': '④ Disponible i ⑤ gastat', 'Por meses': 'Per mesos',
  'Cuestionario final del año': "Qüestionari final de l'any", 'Terminar el año': "Acabar l'any",
  '¿Has ahorrado lo que te propusiste?': "Has estalviat el que et vas proposar?", '¿Has alcanzado tus metas del año?': "Has assolit les teves metes de l'any?",
  '¿Vives tu dinero con más tranquilidad que hace un año?': 'Vius els teus diners amb més tranquil·litat que fa un any?',
  '¿Qué gasto te ha sorprendido más?': "Quina despesa t'ha sorprès més?", '¿Qué costumbre quieres mantener?': 'Quin costum vols mantenir?',
  '¿Qué harás distinto el año que viene?': "Què faràs diferent l'any que ve?",
  'Sigue de cerca un gasto concreto. Es solo una vista: no cambia ningún total.': 'Segueix de prop una despesa concreta. És només una vista: no canvia cap total.',
  'Elegir conceptos': 'Triar conceptes', 'Conceptos vigilados': 'Conceptes vigilats', 'Aún no vigilas ningún concepto.': 'Encara no vigiles cap concepte.',
  'Total del año': "Total de l'any", 'Media de los meses con gasto': 'Mitjana dels mesos amb despesa',
  'Ficheros CSV que se abren con Excel, Numbers o Google Sheets. Para el PDF, en la ventana de imprimir elige «Guardar como PDF» (en el iPhone, pellizca la vista previa hacia fuera y comparte).':
    "Fitxers CSV que s'obren amb Excel, Numbers o Google Sheets. Per al PDF, a la finestra d'imprimir tria «Desa com a PDF» (a l'iPhone, pessiga la previsualització cap enfora i comparteix).",
  'Ficheros CSV que se abren con Excel, Numbers o Google Sheets, y el recuento del año en PDF para guardarlo en Archivos o enviarlo.':
    "Fitxers CSV que s'obren amb Excel, Numbers o Google Sheets, i el recompte de l'any en PDF per desar-lo a Fitxers o enviar-lo.",
  'Guardar o compartir el PDF': 'Desar o compartir el PDF', 'Creando el PDF…': 'Creant el PDF…', 'No se ha podido crear el PDF.': "No s'ha pogut crear el PDF.",
  'Recuento del año en PDF': "Recompte de l'any en PDF", 'La copia completa de todos tus datos está en Ajustes › Copia de tus datos.': 'La còpia completa de totes les teves dades és a Ajustos › Còpia de les teves dades.',
  'Toca un mes para verlo.': 'Toca un mes per veure’l.',

  // Ajustes
  'Idioma': 'Idioma', 'Apariencia': 'Aparença', 'Como el dispositivo': 'Com el dispositiu', 'Claro': 'Clar', 'Oscuro': 'Fosc', 'Castellano': 'Castellà', 'Catalán': 'Català', 'Nombre en castellano': 'Nom en castellà', 'Nombre en catalán': 'Nom en català', 'Basta con uno. Si escribes los dos, cada idioma muestra el suyo.': "N'hi ha prou amb un. Si escrius els dos, cada idioma mostra el seu.",
  'Totales redondeados': 'Totals arrodonits', 'Solo cambia cómo se ven; las cuentas siguen en céntimos': 'Només canvia com es veuen; els comptes continuen en cèntims',
  'Las cuatro categorías son fijas. Un concepto oculto no se ofrece al apuntar, pero sus gastos se conservan.':
    "Les quatre categories són fixes. Un concepte amagat no s'ofereix en apuntar, però les seves despeses es conserven.",
  'Cuenta y sincronización': 'Compte i sincronització', 'Cuenta': 'Compte', 'Última sincronización': 'Última sincronització', 'Sincronizando…': 'Sincronitzant…',
  'Kakebos': 'Kakebos', 'Mi Kakebo': 'El meu Kakebo', 'Solo lo ves tú': 'Només el veus tu', 'Abierto': 'Obert',
  'Cada Kakebo lleva sus propias cuentas: presupuesto, gastos, hucha y cierre de mes.': 'Cada Kakebo porta els seus propis comptes: pressupost, despeses, guardiola i tancament de mes.',
  'La nube aún no está preparada para varios Kakebos.': 'El núvol encara no està preparat per a diversos Kakebos.',
  'Sincronizar ahora': 'Sincronitzar ara', 'Cerrar sesión': 'Tancar la sessió', 'Entrar o crear cuenta': 'Entrar o crear un compte', 'Entrar': 'Entrar',
  'Crear cuenta': 'Crear un compte', 'Crear una cuenta': 'Crear un compte', 'Ya tengo cuenta': 'Ja tinc compte', 'He olvidado la contraseña': 'He oblidat la contrasenya',
  'Recuperar la cuenta': 'Recuperar el compte', 'Enviar enlace': "Enviar l'enllaç", 'Correo': 'Correu', 'Contraseña': 'Contrasenya', 'Contraseña nueva': 'Contrasenya nova',
  'Escribe tu contraseña nueva (mínimo 8 caracteres)': 'Escriu la teva contrasenya nova (mínim 8 caràcters)',
  'Al cerrar sesión, los datos se quedan en este dispositivo pero dejan de sincronizarse.': 'En tancar la sessió, les dades es queden en aquest dispositiu però deixen de sincronitzar-se.',
  'Con una cuenta, tus datos se guardan también en un servidor de la UE y se ven igual en el iPhone, el iPad y el ordenador. Sin cuenta, todo sigue funcionando solo en este dispositivo.':
    "Amb un compte, les teves dades es desen també en un servidor de la UE i es veuen igual a l'iPhone, l'iPad i l'ordinador. Sense compte, tot continua funcionant només en aquest dispositiu.",
  'Este dispositivo ya tiene datos': 'Aquest dispositiu ja té dades',
  'Tu cuenta ya tiene datos en la nube, y este dispositivo también tiene los suyos. ¿Con cuáles te quedas?': 'El teu compte ja té dades al núvol, i aquest dispositiu també té les seves. Amb quines et quedes?',
  'Usar los de la nube': 'Fer servir les del núvol', 'Juntar los de aquí con los de la nube': "Ajuntar les d'aquí amb les del núvol", 'Sí, juntarlos': 'Sí, ajunta-les',
  'Se borran los datos de este dispositivo y se sustituyen por los de tu cuenta. Lo normal al añadir un dispositivo nuevo.':
    "S'esborren les dades d'aquest dispositiu i se substitueixen per les del teu compte. El normal en afegir un dispositiu nou.",
  'Sube también lo de este dispositivo. Puede dejar conceptos repetidos y meses duplicados.': "Puja també el d'aquest dispositiu. Pot deixar conceptes repetits i mesos duplicats.",
  'Avisos': 'Avisos', 'Preparar el mes ': 'Preparar el mes', 'Cerrar el mes': 'Tancar el mes', 'Activar avisos en este dispositivo': 'Activar els avisos en aquest dispositiu',
  'Enviar aviso de prueba': "Enviar un avís de prova", 'Desactivar en este dispositivo': 'Desactivar en aquest dispositiu', 'Llegan por la mañana, hacia las 9.': 'Arriben al matí, cap a les 9.',
  'El primer lunes de cada mes, si aún no lo has preparado': "El primer dilluns de cada mes, si encara no l'has preparat",
  'El primer lunes, si el mes anterior sigue abierto': 'El primer dilluns, si el mes anterior continua obert',
  'El día del cargo de una compra a crédito pendiente': 'El dia del càrrec d’una compra a crèdit pendent',
  'Avisos activados en este dispositivo.': 'Avisos activats en aquest dispositiu.', 'Avisos desactivados en este dispositivo.': 'Avisos desactivats en aquest dispositiu.',
  'No se ha podido enviar el aviso de prueba.': "No s'ha pogut enviar l'avís de prova.",
  'Los avisos necesitan la cuenta: entra en «Cuenta y sincronización».': 'Els avisos necessiten el compte: entra a «Compte i sincronització».',
  'En el iPhone y el iPad, los avisos solo funcionan con la app instalada (Safari › Compartir › Añadir a pantalla de inicio). Ábrela desde su icono y vuelve aquí.':
    "A l'iPhone i l'iPad, els avisos només funcionen amb l'app instal·lada (Safari › Comparteix › Afegeix a la pantalla d'inici). Obre-la des de la seva icona i torna aquí.",
  'Has denegado los avisos. Puedes permitirlos en Ajustes del iPhone › Notificaciones › 五Duros.': "Has denegat els avisos. Pots permetre'ls a Configuració de l'iPhone › Notificacions › 五Duros.",
  'Bloqueo': 'Bloqueig', 'Pedir Face ID, Touch ID o código': 'Demanar Face ID, Touch ID o codi', 'Al abrir la app y al volver a ella. Se activa en cada dispositivo.': "En obrir l'app i en tornar-hi. S'activa a cada dispositiu.",
  'Bloquear tras': 'Bloquejar després de', 'Al salir': 'En sortir', '1 minuto': '1 minut', '5 minutos': '5 minuts', '15 minutos': '15 minuts',
  'No se ha podido activar el bloqueo en este dispositivo.': "No s'ha pogut activar el bloqueig en aquest dispositiu.",
  '五Duros está bloqueada': '五Duros està bloquejada', 'Desbloquear': 'Desbloquejar', 'Usar la contraseña de la cuenta': 'Fer servir la contrasenya del compte',
  'No se ha podido comprobar. Vuelve a intentarlo.': "No s'ha pogut comprovar. Torna-ho a provar.", 'Contraseña incorrecta.': 'Contrasenya incorrecta.',
  'Copia de tus datos': 'Còpia de les teves dades', 'Descargar copia': 'Descarregar la còpia', 'Restaurar una copia': 'Restaurar una còpia', 'Restaurar': 'Restaurar',
  'Un fichero con todos tus datos, en formato abierto (JSON). Además, con cuenta, cada noche se guarda una copia automática aparte.':
    'Un fitxer amb totes les teves dades, en format obert (JSON). A més, amb compte, cada nit es desa una còpia automàtica a part.',
  'Copia descargada. Guárdala en Archivos, iCloud Drive o donde prefieras.': "Còpia descarregada. Desa-la a Fitxers, iCloud Drive o on prefereixis.",
  'Es una copia nocturna cifrada. Escribe la contraseña de la copia.': 'És una còpia nocturna xifrada. Escriu la contrasenya de la còpia.', 'Contraseña de la copia': 'Contrasenya de la còpia',
  'Se sustituirán los datos de este dispositivo por los de la copia. Si tienes cuenta, la copia se subirá y ganará a lo que haya en la nube.':
    "Se substituiran les dades d'aquest dispositiu per les de la còpia. Si tens compte, la còpia es pujarà i guanyarà al que hi hagi al núvol.",
  'Este fichero no es una copia de 五Duros.': 'Aquest fitxer no és una còpia de 五Duros.', 'Copia dañada.': 'Còpia malmesa.', 'Contraseña de la copia incorrecta.': 'Contrasenya de la còpia incorrecta.',
  'Solo para probar esta versión': 'Només per provar aquesta versió', 'Modo prueba': 'Mode prova',
  'Deja apuntar antes del 4 de enero de 2027 y cerrar un mes antes de que termine': 'Deixa apuntar abans del 4 de gener de 2027 i tancar un mes abans que acabi',
  'Borrar datos de prueba': 'Esborrar les dades de prova', 'Datos de prueba borrados.': 'Dades de prova esborrades.',
  '¿Borrar todos los datos de este dispositivo (meses, gastos, conceptos, hucha)?': "Vols esborrar totes les dades d'aquest dispositiu (mesos, despeses, conceptes, guardiola)?",
  'Para borrar los datos de prueba, cierra antes la sesión: si no, volverían desde la nube.': 'Per esborrar les dades de prova, tanca abans la sessió: si no, tornarien des del núvol.',
  'Ver la página de comprobaciones de cálculo': 'Veure la pàgina de comprovacions de càlcul',
  'Tus datos se guardan en este dispositivo y en la nube (UE).': 'Les teves dades es desen en aquest dispositiu i al núvol (UE).',
  'Sin cuenta, los datos se guardan solo en este dispositivo.': 'Sense compte, les dades es desen només en aquest dispositiu.',
  'Hay una versión nueva de 五Duros': 'Hi ha una versió nova de 五Duros', 'Actualizar': 'Actualitzar',
  'Subir': 'Pujar', 'Bajar': 'Baixar', 'Ocultar': 'Amagar', 'Mostrar': 'Mostrar', ' (oculto)': ' (amagat)',

  // Mensajes de error
  'Correo o contraseña incorrectos.': 'Correu o contrasenya incorrectes.', 'Falta confirmar el correo: abre el enlace que te ha llegado.': "Falta confirmar el correu: obre l'enllaç que t'ha arribat.",
  'Ya existe una cuenta con ese correo: entra con tu contraseña.': 'Ja existeix un compte amb aquest correu: entra amb la teva contrasenya.',
  'La contraseña debe tener al menos 8 caracteres.': 'La contrasenya ha de tenir almenys 8 caràcters.', 'Esta cuenta no tiene permiso para guardar datos en la nube.': 'Aquest compte no té permís per desar dades al núvol.',
  'Sin conexión. Se sincronizará cuando vuelva.': 'Sense connexió. Se sincronitzarà quan torni.', 'Demasiados intentos. Espera unos minutos.': 'Massa intents. Espera uns minuts.',
  'Te he enviado un correo. Abre el enlace para confirmar la cuenta y después entra aquí con tu contraseña.': "T'he enviat un correu. Obre l'enllaç per confirmar el compte i després entra aquí amb la teva contrasenya.",
  'Si existe la cuenta, te llegará un correo con un enlace para poner una contraseña nueva.': 'Si el compte existeix, et arribarà un correu amb un enllaç per posar una contrasenya nova.',
  'antes de preparar este mes hay que cerrar el anterior': "abans de preparar aquest mes cal tancar l'anterior", 'antes hay que cerrar el mes anterior': 'abans cal tancar el mes anterior',
  'el ahorro previo no puede superar ingresos menos gastos fijos': "l'estalvi previ no pot superar ingressos menys despeses fixes", 'el concepto necesita un nombre': 'el concepte necessita un nom',
  'el día de cargo no puede ser anterior a la compra': 'el dia del càrrec no pot ser anterior a la compra',
  'el gasto semanal previsto por las semanas del mes supera ingresos menos gastos fijos': 'la despesa setmanal prevista per les setmanes del mes supera ingressos menys despeses fixes',
  'el importe debe ser mayor que cero': "l'import ha de ser més gran que zero", 'el ingreso necesita un concepto': "l'ingrés necessita un concepte", 'el mes no existe': 'el mes no existeix',
  'el mes siguiente ya está confirmado; apúntalo como gasto': "el mes següent ja està confirmat; apunta-ho com a despesa", 'el reparto no suma exactamente el saldo': 'el repartiment no suma exactament el saldo',
  'en la opción B el ahorro previo debe ser mayor que cero': "a l'opció B l'estalvi previ ha de ser més gran que zero", 'en la opción C el gasto semanal previsto debe ser mayor que cero': "a l'opció C la despesa setmanal prevista ha de ser més gran que zero",
  'escribe el texto': 'escriu el text', 'escribe la meta': 'escriu la meta', 'escribe tu nombre para firmar': 'escriu el teu nom per signar',
  'ese mes está cerrado; corrige con un apunte en el mes en curso': 'aquest mes està tancat; corregeix-ho amb un apunt al mes en curs', 'este mes ya no se puede cambiar': 'aquest mes ja no es pot canviar',
  'falta el concepto': 'falta el concepte', 'falta el importe': "falta l'import", 'falta la categoría': 'falta la categoria', 'falta la fecha': 'falta la data',
  'la compra necesita un concepto': 'la compra necessita un concepte', 'mes no válido': 'mes no vàlid', 'no se puede sacar más que el saldo de la hucha': 'no es pot treure més que el saldo de la guardiola',
  'una compra ya resuelta no se borra': 'una compra ja resolta no s’esborra', 'ya existe un concepto con ese nombre en esta categoría': 'ja existeix un concepte amb aquest nom en aquesta categoria',

  // Trozos de frases partidas por cifras
  '. Las respuestas son tuyas.': '. Les respostes són teves.', '. Mientras, puedes seguir apuntando gastos.': '. Mentrestant, pots continuar apuntant despeses.',
  '. Toca un mes para verlo.': ". Toca un mes per veure'l.", '. Ve al mes siguiente para prepararlo.': '. Ves al mes següent per preparar-lo.', ': estimado': ': estimat',
  'Antes hay que cerrar': 'Abans cal tancar', 'Aún no hay meses cerrados en': 'Encara no hi ha mesos tancats el', 'Calendario de': 'Calendari de',
  'Datos de apoyo: ahorro acumulado': 'Dades de suport: estalvi acumulat', '; metas cumplidas': '; metes complertes', 'Del': 'Del', 'al': 'al', 'de': 'de',
  'Firmado el': 'Signat el', 'Gastos de': 'Despeses de', 'Mi compromiso para': 'El meu compromís per al', 'Opción': 'Opció', 'Preparar': 'Preparar',
  'Resuelta:': 'Resolta:', 'apuntada como gasto': 'apuntada com a despesa', 'gasto fijo del mes siguiente': 'despesa fixa del mes següent',
  'Resumen de los meses de': 'Resum dels mesos de', 'Revisa el paso 3:': 'Revisa el pas 3:', 'Si no gastas más, la semana': 'Si no gastes més, la setmana',
  'empieza con': 'comença amb', 'del mes siguiente': 'del mes següent', 'Terminado el': 'Acabat el', 'terminado el': 'acabat el',
  'Tu primer mes es el que empieza el lunes': 'El teu primer mes és el que comença el dilluns', 'de 12 meses cerrados': 'de 12 mesos tancats',
  'en Extras, hoy.': 'a Extres, avui.', 'se suman al ahorro del mes.': "se sumen a l'estalvi del mes.", 'semanas te pasas de ① − ②.': 'setmanes et passes de ① − ②.',
  'la categoría con más gasto fue': 'la categoria amb més despesa va ser', '; el mes con más gasto,': '; el mes amb més despesa,', '; la categoría con más gasto fue': '; la categoria amb més despesa va ser',
  '· cargo': '· càrrec', '· disponible del mes': '· disponible del mes', '· gastado': '· gastat', '¿Has mantenido intacto el ahorro': "Has mantingut intacte l'estalvi",
  '② y ④ no cambian.': '② i ④ no canvien.', '④ será el monedero de la semana 1. Opción': '④ serà el moneder de la setmana 1. Opció', '五Duros · Recuento de': '五Duros · Recompte de',
  'en la hucha. Lo que saques suma al ④ de este mes y al monedero de esta semana. No cuenta como ingreso ni cambia el ahorro.':
    "a la guardiola. El que en treguis suma al ④ d'aquest mes i al moneder d'aquesta setmana. No compta com a ingrés ni canvia l'estalvi.",
  '. Elige cómo ahorrar este mes (': '. Tria com estalviar aquest mes (', 'semanas).': 'setmanes).', 'Apuntar gasto': 'Apuntar despesa',
  'previsto': 'previst', 'previo': 'previ', 'Ayer': 'Ahir',
};

// Patrones para textos con cifras o nombres dentro. $1, $2… se traducen también.
const PATRONES: [RegExp, string][] = [
  [/^Compartido: (.+) y (.+)$/, 'Compartit: $1 i $2'], [/^Lo apuntó (.+)$/, 'Ho va apuntar $1'],
  [/^Kakebo abierto: (.+)\. Cambiar de Kakebo$/, 'Kakebo obert: $1. Canviar de Kakebo'],
  [/^Preparar (\S+)$/, 'Preparar $1'], [/^Cerrar (\S+)$/, 'Tancar $1'], [/^Semana (\d+) · (.+)$/, 'Setmana $1 · $2'], [/^Año (\d+)$/, 'Any $1'],
  [/^Informes (\d+)$/, 'Informes $1'], [/^Guardar en (.+)$/, 'Desar a $1'], [/^Guardado: (.+) en (.+)$/, 'Desat: $1 a $2'], [/^Quitar (.+)$/, 'Treure $1'],
  [/^Subir (.+)$/, 'Pujar $1'], [/^Bajar (.+)$/, 'Baixar $1'], [/^Copia restaurada: (\d+) registros\.$/, 'Còpia restaurada: $1 registres.'],
  [/^Aviso de prueba enviado a (\d+) dispositivo\(s\)\.$/, "Avís de prova enviat a $1 dispositiu(s)."],
  [/^Tu primer mes empieza el lunes (.+)\. Hasta entonces solo se prepara la app\.$/, "El teu primer mes comença el dilluns $1. Fins aleshores només es prepara l'app."],
  [/^Tu primer mes es el que empieza el lunes (.+)\. Ve al mes siguiente para prepararlo\.$/, 'El teu primer mes és el que comença el dilluns $1. Ves al mes següent per preparar-lo.'],
  [/^Antes hay que cerrar (\S+)\. Mientras, puedes seguir apuntando gastos\.$/, 'Abans cal tancar $1. Mentrestant, pots continuar apuntant despeses.'],
  [/^hace (\d+) min$/, 'fa $1 min'], [/^Mi compromiso para (\d+)$/, 'El meu compromís per al $1'], [/^Firmado el (.+)$/, 'Signat el $1'],
  [/^Del (.+) al (.+)\. Toca un mes para verlo\.$/, "Del $1 al $2. Toca un mes per veure'l."], [/^(\d+) de 12 meses cerrados$/, '$1 de 12 mesos tancats'],
  [/^Gastos de (\d+) \(CSV\)$/, 'Despeses de $1 (CSV)'], [/^Resumen de los meses de (\d+) \(CSV\)$/, 'Resum dels mesos de $1 (CSV)'], [/^Opción ([ABC])$/, 'Opció $1'],
  [/^Terminado el (.+)$/, 'Acabat el $1'], [/^Año (\d+) terminado el (.+)\.$/, 'Any $1 acabat el $2.'], [/^Aún no hay meses cerrados en (\d+)\.$/, 'Encara no hi ha mesos tancats el $1.'],
  [/^Hoy, (.+)$/, 'Avui, $1'], [/^Ayer, (.+)$/, 'Ahir, $1'], [/^Quedan (.+)$/, 'Queden $1'], [/^Gastado (.+)$/, 'Gastat $1'], [/^(\d)\. (.+)$/, '$1. $2'],
  [/^(RN\d+|F[\d.]+|DOC\d+): (.+)$/, '$2'], [/^(\S+) · disponible del mes$/, '$1 · disponible del mes'], [/^Monedero de la semana (\d+)$/, 'Moneder de la setmana $1'],
  [/^Presupuesto del mes pendiente: prepáralo en Ver › Mes\.$/, 'Pressupost del mes pendent: prepara’l a Veure › Mes.'], [/^Calendario de (\S+)$/, 'Calendari de $1'],
  [/^Revisa el paso 3: (.+)$/, 'Revisa el pas 3: $1'], [/^Opción ([ABC]) (.+)$/, 'Opció $1 $2'], [/^④ será el monedero de la semana 1\. Opción ([ABC])\.$/, '④ serà el moneder de la setmana 1. Opció $1.'],
  [/^① − ② = (.*)$/, '① − ② = $1'], [/^\. Elige cómo ahorrar este mes \((\d) semanas\)\.$/, ". Tria com estalviar aquest mes ($1 setmanes)."],
  [/^Cambiar (.+)$/, 'Canviar $1'], [/^Disponible al empezar la semana (\d+)$/, 'Disponible en començar la setmana $1'],
  [/^Estimado para gastar esta semana:$/, 'Estimat per gastar aquesta setmana:'], [/^Te has pasado del estimado de la semana$/, "T'has passat de l'estimat de la setmana"],
  [/^(\d+) % del estimado de la semana$/, "$1 % de l'estimat de la setmana"],
  [/^Monedero de la semana (\d+) · (.+)$/, 'Moneder de la setmana $1 · $2'], [/^Contraseña nueva$/, 'Contrasenya nova'],
  [/^(.+) \(hoy\)$/, '$1 (avui)'], [/^¿Has mantenido intacto el ahorro (previsto|previo)\?$/, "Has mantingut intacte l'estalvi $1?"], [/^previsto$/, 'previst'], [/^previo$/, 'previ'],
  [/^(Supervivencia|Ocio y vicio|Cultura|Extras), (.+)$/, '$1, $2'],
  [/^Importe (.+)\. (Cerrar|Abrir) teclado$/, 'Import $1. $2 el teclat'], [/^Sin gastos$/, 'Sense despeses'],
];

const MESES_CA: Record<string, string> = {
  enero: 'gener', febrero: 'febrer', marzo: 'març', abril: 'abril', mayo: 'maig', junio: 'juny', julio: 'juliol', agosto: 'agost',
  septiembre: 'setembre', octubre: 'octubre', noviembre: 'novembre', diciembre: 'desembre',
};
const MES3_CA: Record<string, string> = { ene: 'gen', feb: 'febr', mar: 'març', abr: 'abr', may: 'maig', jun: 'juny', jul: 'jul', ago: 'ag', sep: 'set', oct: 'oct', nov: 'nov', dic: 'des' };
const DIAS_CA: Record<string, string> = { lunes: 'dilluns', martes: 'dimarts', miércoles: 'dimecres', jueves: 'dijous', viernes: 'divendres', sábado: 'dissabte', domingo: 'diumenge' };
const DIA1_CA: Record<string, string> = { L: 'Dl', M: 'Dt', X: 'Dc', J: 'Dj', V: 'Dv', S: 'Ds', D: 'Dg' };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function palabras(t: string): string {
  return t
    .replace(/\bde (abril|agosto|octubre)\b/gi, (_m, w: string) => `d'${MESES_CA[w.toLowerCase()]}`)
    .replace(/\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/gi, (w) => (w[0] === w[0].toUpperCase() ? cap(MESES_CA[w.toLowerCase()]) : MESES_CA[w]))
    .replace(/\b(lunes|martes|miércoles|jueves|viernes|sábado|domingo)\b/gi, (w) => (w[0] === w[0].toUpperCase() ? cap(DIAS_CA[w.toLowerCase()]) : DIAS_CA[w]))
    .replace(/(\d[ -]|^)(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\b/g, (_m, a: string, w: string) => a + MES3_CA[w]);
}

export function traducirTexto(t: string, prof = 0): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(t)!;
  const [, a, nucleo, z] = m;
  if (!nucleo) return t;
  if (PROPIOS[nucleo] !== undefined) return a + PROPIOS[nucleo] + z;
  if (CA[nucleo] !== undefined) return a + CA[nucleo] + z;
  if (/^[LMXJVSD]$/.test(nucleo)) return a + DIA1_CA[nucleo] + z;
  const d1 = /^([LMXJVSD]) (\d+)$/.exec(nucleo);
  if (d1) return `${a}${DIA1_CA[d1[1]]} ${d1[2]}${z}`;
  if (prof < 2) {
    for (const [re, rep] of PATRONES) {
      const r = re.exec(nucleo);
      if (r) return a + palabras(rep.replace(/\$(\d)/g, (_x, i: string) => traducirTexto(r[Number(i)] ?? '', prof + 1))) + z;
    }
  }
  return a + palabras(nucleo) + z;
}

// Nombres en catalán que el usuario pone a sus conceptos (castellano → catalán).
let PROPIOS: Record<string, string> = {};

/** Nombre del concepto en catalán: el que puso el usuario o el de la lista de la app. */
export function nombreCatalan(c: { nombre: string; nombreCa?: string }): string {
  return c.nombreCa ?? PROPIOS[c.nombre] ?? CA[c.nombre] ?? c.nombre;
}

// ───── Capa sobre la pantalla ─────

const ORIGINAL = new WeakMap<Node, string>();
const ATRIBUTOS = ['placeholder', 'aria-label', 'title'];
let idioma: Idioma = 'es';
let observador: MutationObserver | null = null;
let aplicando = false;

function nodoTexto(n: Text) {
  const p = n.parentElement;
  if (!p || p.closest('textarea, script, style, [data-sin-traducir]')) return;
  const actual = n.data;
  const prev = ORIGINAL.get(n);
  // Si Preact ha cambiado el texto, el nuevo es el original en castellano.
  const original = prev !== undefined && actual === traducirTexto(prev) ? prev : actual;
  ORIGINAL.set(n, original);
  const nuevo = idioma === 'ca' ? traducirTexto(original) : original;
  if (nuevo !== actual) n.data = nuevo;
}

function elemento(el: Element) {
  for (const at of ATRIBUTOS) {
    const v = el.getAttribute(at);
    if (v === null) continue;
    const clave = `data-es-${at}`;
    const prev = el.getAttribute(clave);
    const original = prev !== null && v === traducirTexto(prev) ? prev : v;
    if (prev !== original) el.setAttribute(clave, original);
    const nuevo = idioma === 'ca' ? traducirTexto(original) : original;
    if (nuevo !== v) el.setAttribute(at, nuevo);
  }
}

function recorrer(raiz: Node) {
  if (raiz.nodeType === Node.TEXT_NODE) return nodoTexto(raiz as Text);
  if (raiz.nodeType !== Node.ELEMENT_NODE) return;
  elemento(raiz as Element);
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) nodoTexto(n as Text);
    else elemento(n as Element);
  }
}

export function ponerIdioma(nuevo: Idioma) {
  idioma = nuevo;
  document.documentElement.lang = nuevo;
  const raiz = document.body;
  aplicando = true;
  recorrer(raiz);
  aplicando = false;
  if (!observador) {
    observador = new MutationObserver((ms) => {
      if (aplicando) return;
      aplicando = true;
      for (const m of ms) {
        if (m.type === 'characterData') nodoTexto(m.target as Text);
        else if (m.type === 'attributes') elemento(m.target as Element);
        else m.addedNodes.forEach(recorrer);
      }
      aplicando = false;
    });
    observador.observe(raiz, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });
  }
}

/** Actualiza los nombres en catalán de los conceptos y vuelve a traducir la pantalla. */
export function ponerNombresPropios(conceptos: { nombre: string; nombreCa?: string }[]) {
  const nuevos: Record<string, string> = {};
  for (const c of conceptos) if (c.nombreCa) nuevos[c.nombre] = c.nombreCa;
  const igual = Object.keys(nuevos).length === Object.keys(PROPIOS).length && Object.entries(nuevos).every(([k, v]) => PROPIOS[k] === v);
  if (igual) return;
  const enCatalan = idioma === 'ca' && typeof document !== 'undefined' && !!document.body;
  aplicando = true;
  // Primero se vuelve al castellano con los nombres antiguos, luego se traduce con los nuevos.
  if (enCatalan) { idioma = 'es'; recorrer(document.body); }
  PROPIOS = nuevos;
  if (enCatalan) { idioma = 'ca'; recorrer(document.body); }
  aplicando = false;
}
