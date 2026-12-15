// Generates src/i18n.js from src/i18n-keys.json (the Hebrew source strings, in order)
// and the translations below (one line per key, "-" = not shown on its own).
//   node tools/i18n-gen.js
const fs = require("fs");
const path = require("path");
const keys = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "src", "i18n-keys.json"), "utf8"));

// patterns for sentences that are put together from parts (same order in every language)
const PATTERNS = [
  "(\\d+) עצירות",
  "עניתם נכון בניסיון הראשון על (\\d+) מתוך (\\d+) שאלות",
  "נטענו (\\d+) פונטים מהמחשב",
  "^נשמר: ",
  "^השמירה נכשלה: ",
  "שומר… (\\d+)%",
  "יש (\\d+) שאלות שלא סומנה בהן תשובה נכונה\\. לשמור בכל זאת\\?",
  "^הקובץ ירד לתיקיית ההורדות: ",
  "^תשובה (\\d+)$",
];

const L = {};
const P = {};

L.en = `Correct!
Wrong
This is not a valid mp4int file
The mp4int file is damaged
Continue
Could not open the file
Stops
Regular video
The browser cannot play the video in this file (its encoding may not be supported on this computer)
The video has ended
-
-
-
Watch again
This is how a question will look in the video
First answer
Second answer
Third answer
The font was saved, but the browser could not load it
This browser does not give access to the fonts on this computer. You can upload a font file instead.
-
-
Permission to read the fonts on this computer was not granted
Fonts inside the file
Common fonts
Fonts on this computer
Current
Font
Text size
Text color
Text shadow
Alignment
Center
Start side
End side
Writing direction
Right to left (Hebrew)
Left to right
Card color
Card opacity
Rounded corners
Button color
Button text
Border color
Background dimming
Background blur
General design for all stops
Fonts
Upload a font file
Computer fonts
A font that you upload or pick from "Fonts on this computer" is saved inside the mp4int file, so it looks the same on every computer. Fonts from "Common fonts" are not saved in the file.
Reset to the default design
When the answer is correct
When the answer is wrong
Text
Sound
Default sound
No sound
My own sound…
Default mark
Image or video
Choose
Remove
Duration (seconds)
▶ Preview and play
A feedback video plays to the end and then the video continues. For an image and for the default mark, set the duration in seconds.
Open a video first
Title
Your question?
Answer 1
Answer 2
(no text)
Card
Question
Player time
Open a video to start.
Pause the video where you want a question and click "+ Question here". You can also add a card with an image and text. Clicking a stop in the list or a dot on the timeline opens it for editing.
Duplicate
Delete
Stop time
Question
Extra text
Optional
Image
Replace
Choose image
Image position
Above the text
Card background (text on top of it)
Full screen behind the card
Button text
Answers
Answer
Correct answer
After choosing: automatic
Continue the video
Try again
Jump to another part…
Jump to time
+ Answer
"Automatic": a correct answer continues the video, and a wrong answer lets you try again. "Jump to another part" sends to a time you choose, for example back to the explanation. To choose a time, seek the video to the right place and click "Player time".
Special design for this stop
Back to the general design
The browser cannot play this video. The file will still be saved as it is.
▶ Test
■ Back to editing
There are unsaved changes. Open another file anyway?
-
-
Saving…
-
-
Direct saving failed, downloading the file instead
-
Play
Play / Pause (Space)
Click or drag to seek
Mute (M)
Volume
Full screen (F or F11)
Open file
Drop a
file here, or click to choose one
The video is shown in its original quality, without re-encoding
Video name
One second back
One frame back
One frame forward
One second forward
Click to seek in the video
Open video or mp4int
Save
Save as
Drop a video (or an existing
file) here, or click to choose
The video is saved inside the file as it is, without re-encoding and without quality loss
+ Question here
+ Image/text card here
Design
Feedback and sounds`;
P.en = ["$1 stops", "You answered $1 of $2 questions correctly on the first try", "Loaded $1 fonts from this computer", "Saved: ", "Saving failed: ", "Saving… $1%", "$1 questions have no correct answer marked. Save anyway?", "The file was downloaded to the Downloads folder: ", "Answer $1"];

L.es = `¡Correcto!
Incorrecto
Este no es un archivo mp4int válido
El archivo mp4int está dañado
Continuar
No se pudo abrir el archivo
Paradas
Vídeo normal
El navegador no puede reproducir el vídeo de este archivo (puede que su codificación no sea compatible con este ordenador)
El vídeo ha terminado
-
-
-
Ver de nuevo
Así se verá una pregunta en el vídeo
Primera respuesta
Segunda respuesta
Tercera respuesta
La fuente se guardó, pero el navegador no pudo cargarla
Este navegador no da acceso a las fuentes del ordenador. Puedes subir un archivo de fuente en su lugar.
-
-
No se concedió permiso para leer las fuentes del ordenador
Fuentes dentro del archivo
Fuentes comunes
Fuentes del ordenador
Actual
Fuente
Tamaño del texto
Color del texto
Sombra del texto
Alineación
Centro
Lado inicial
Lado final
Dirección de escritura
De derecha a izquierda (hebreo)
De izquierda a derecha
Color de la tarjeta
Opacidad de la tarjeta
Esquinas redondeadas
Color de los botones
Texto de los botones
Color del borde
Oscurecer el fondo
Desenfocar el fondo
Diseño general para todas las paradas
Fuentes
Subir un archivo de fuente
Fuentes del ordenador
Una fuente que subes o eliges de "Fuentes del ordenador" se guarda dentro del archivo mp4int, por lo que se ve igual en cualquier ordenador. Las fuentes de "Fuentes comunes" no se guardan en el archivo.
Restablecer el diseño predeterminado
Cuando la respuesta es correcta
Cuando la respuesta es incorrecta
Texto
Sonido
Sonido predeterminado
Sin sonido
Mi propio sonido…
Marca predeterminada
Imagen o vídeo
Elegir
Quitar
Duración (segundos)
▶ Vista previa y reproducir
Un vídeo de respuesta se reproduce hasta el final y luego continúa. Para una imagen y para la marca predeterminada, define la duración en segundos.
Primero abre un vídeo
Título
¿Tu pregunta?
Respuesta 1
Respuesta 2
(sin texto)
Tarjeta
Pregunta
Tiempo del reproductor
Abre un vídeo para empezar.
Pausa el vídeo donde quieras una pregunta y haz clic en "+ Pregunta aquí". También puedes añadir una tarjeta con imagen y texto. Al hacer clic en una parada de la lista o en un punto de la línea de tiempo se abre para editarla.
Duplicar
Eliminar
Tiempo de la parada
Pregunta
Texto adicional
Opcional
Imagen
Reemplazar
Elegir imagen
Posición de la imagen
Sobre el texto
Fondo de la tarjeta (se escribe encima)
Pantalla completa detrás de la tarjeta
Texto del botón
Respuestas
Respuesta
Respuesta correcta
Después de elegir: automático
Continuar el vídeo
Intentar de nuevo
Saltar a otra parte…
Saltar al tiempo
+ Respuesta
"Automático": una respuesta correcta continúa el vídeo y una incorrecta permite intentarlo de nuevo. "Saltar a otra parte" envía al tiempo que elijas, por ejemplo de vuelta a la explicación. Para elegir un tiempo, lleva el vídeo al lugar deseado y haz clic en "Tiempo del reproductor".
Diseño especial para esta parada
Volver al diseño general
El navegador no puede reproducir este vídeo. El archivo se guardará tal como está.
▶ Probar
■ Volver a editar
Hay cambios sin guardar. ¿Abrir otro archivo de todos modos?
-
-
Guardando…
-
-
El guardado directo falló, se descarga el archivo en su lugar
-
Reproducir
Reproducir / Pausar (Espacio)
Haz clic o arrastra para saltar
Silenciar (M)
Volumen
Pantalla completa (F o F11)
Abrir archivo
Arrastra aquí un archivo
o haz clic para elegir uno
El vídeo se muestra en su calidad original, sin recodificar
Nombre del vídeo
Un segundo atrás
Un fotograma atrás
Un fotograma adelante
Un segundo adelante
Haz clic para saltar en el vídeo
Abrir vídeo o mp4int
Guardar
Guardar como
Arrastra aquí un vídeo (o un archivo
existente) o haz clic para elegir
El vídeo se guarda dentro del archivo tal como está, sin recodificar y sin perder calidad
+ Pregunta aquí
+ Tarjeta de imagen/texto aquí
Diseño
Respuestas y sonidos`;
P.es = ["$1 paradas", "Respondiste bien a la primera $1 de $2 preguntas", "Se cargaron $1 fuentes del ordenador", "Guardado: ", "Error al guardar: ", "Guardando… $1%", "Hay $1 preguntas sin respuesta correcta marcada. ¿Guardar de todos modos?", "El archivo se descargó en la carpeta Descargas: ", "Respuesta $1"];

L.fr = `Correct !
Incorrect
Ce n'est pas un fichier mp4int valide
Le fichier mp4int est endommagé
Continuer
Impossible d'ouvrir le fichier
Arrêts
Vidéo normale
Le navigateur ne peut pas lire la vidéo de ce fichier (son encodage n'est peut-être pas pris en charge sur cet ordinateur)
La vidéo est terminée
-
-
-
Revoir
Voici à quoi ressemblera une question dans la vidéo
Première réponse
Deuxième réponse
Troisième réponse
La police a été enregistrée, mais le navigateur n'a pas pu la charger
Ce navigateur ne donne pas accès aux polices de l'ordinateur. Vous pouvez importer un fichier de police à la place.
-
-
L'autorisation de lire les polices de l'ordinateur n'a pas été accordée
Polices dans le fichier
Polices courantes
Polices de l'ordinateur
Actuelle
Police
Taille du texte
Couleur du texte
Ombre du texte
Alignement
Centre
Côté début
Côté fin
Sens d'écriture
De droite à gauche (hébreu)
De gauche à droite
Couleur de la carte
Opacité de la carte
Coins arrondis
Couleur des boutons
Texte des boutons
Couleur de la bordure
Assombrir le fond
Flouter le fond
Design général pour tous les arrêts
Polices
Importer un fichier de police
Polices de l'ordinateur
Une police importée ou choisie dans « Polices de l'ordinateur » est enregistrée dans le fichier mp4int, elle s'affiche donc de la même façon sur tous les ordinateurs. Les polices de « Polices courantes » ne sont pas enregistrées dans le fichier.
Rétablir le design par défaut
Quand la réponse est correcte
Quand la réponse est fausse
Texte
Son
Son par défaut
Sans son
Mon propre son…
Symbole par défaut
Image ou vidéo
Choisir
Retirer
Durée (secondes)
▶ Aperçu et lecture
Une vidéo de retour est lue jusqu'à la fin, puis la vidéo continue. Pour une image et pour le symbole par défaut, réglez la durée en secondes.
Ouvrez d'abord une vidéo
Titre
Votre question ?
Réponse 1
Réponse 2
(sans texte)
Carte
Question
Temps du lecteur
Ouvrez une vidéo pour commencer.
Mettez la vidéo en pause là où vous voulez une question et cliquez sur « + Question ici ». Vous pouvez aussi ajouter une carte avec une image et du texte. Cliquer sur un arrêt dans la liste ou sur un point de la ligne de temps l'ouvre pour le modifier.
Dupliquer
Supprimer
Temps de l'arrêt
Question
Texte supplémentaire
Facultatif
Image
Remplacer
Choisir une image
Position de l'image
Au-dessus du texte
Fond de la carte (texte par-dessus)
Plein écran derrière la carte
Texte du bouton
Réponses
Réponse
Bonne réponse
Après le choix : automatique
Continuer la vidéo
Réessayer
Aller à un autre passage…
Aller au temps
+ Réponse
« Automatique » : une bonne réponse continue la vidéo, une mauvaise réponse permet de réessayer. « Aller à un autre passage » envoie au temps de votre choix, par exemple retour à l'explication. Pour choisir un temps, placez la vidéo au bon endroit et cliquez sur « Temps du lecteur ».
Design spécial pour cet arrêt
Revenir au design général
Le navigateur ne peut pas lire cette vidéo. Le fichier sera quand même enregistré tel quel.
▶ Tester
■ Retour à l'édition
Il y a des modifications non enregistrées. Ouvrir un autre fichier quand même ?
-
-
Enregistrement…
-
-
L'enregistrement direct a échoué, téléchargement du fichier à la place
-
Lire
Lire / Pause (Espace)
Cliquez ou faites glisser pour avancer
Muet (M)
Volume
Plein écran (F ou F11)
Ouvrir un fichier
Déposez ici un fichier
ou cliquez pour en choisir un
La vidéo est affichée dans sa qualité d'origine, sans réencodage
Nom de la vidéo
Une seconde en arrière
Une image en arrière
Une image en avant
Une seconde en avant
Cliquez pour vous déplacer dans la vidéo
Ouvrir une vidéo ou un mp4int
Enregistrer
Enregistrer sous
Déposez ici une vidéo (ou un fichier
existant) ou cliquez pour choisir
La vidéo est enregistrée dans le fichier telle quelle, sans réencodage et sans perte de qualité
+ Question ici
+ Carte image/texte ici
Design
Retours et sons`;
P.fr = ["$1 arrêts", "Vous avez répondu juste du premier coup à $1 questions sur $2", "$1 polices chargées depuis l'ordinateur", "Enregistré : ", "Échec de l'enregistrement : ", "Enregistrement… $1%", "$1 questions n'ont pas de bonne réponse cochée. Enregistrer quand même ?", "Le fichier a été téléchargé dans le dossier Téléchargements : ", "Réponse $1"];

L.ru = `Правильно!
Неправильно
Это не корректный файл mp4int
Файл mp4int повреждён
Продолжить
Не удалось открыть файл
Остановки
Обычное видео
Браузер не может воспроизвести видео из этого файла (возможно, его кодировка не поддерживается на этом компьютере)
Видео закончилось
-
-
-
Смотреть снова
Так будет выглядеть вопрос в видео
Первый ответ
Второй ответ
Третий ответ
Шрифт сохранён, но браузер не смог его загрузить
Этот браузер не даёт доступа к шрифтам компьютера. Вместо этого можно загрузить файл шрифта.
-
-
Разрешение на чтение шрифтов компьютера не получено
Шрифты внутри файла
Распространённые шрифты
Шрифты на компьютере
Текущий
Шрифт
Размер текста
Цвет текста
Тень текста
Выравнивание
По центру
К началу
К концу
Направление письма
Справа налево (иврит)
Слева направо
Цвет карточки
Непрозрачность карточки
Скруглённые углы
Цвет кнопок
Текст кнопок
Цвет рамки
Затемнение фона
Размытие фона
Общее оформление для всех остановок
Шрифты
Загрузить файл шрифта
Шрифты компьютера
Шрифт, который вы загрузили или выбрали из списка «Шрифты на компьютере», сохраняется внутри файла mp4int и поэтому выглядит одинаково на любом компьютере. Шрифты из списка «Распространённые шрифты» в файл не сохраняются.
Сбросить оформление по умолчанию
При правильном ответе
При ошибке
Текст
Звук
Звук по умолчанию
Без звука
Свой звук…
Значок по умолчанию
Картинка или видео
Выбрать
Убрать
Длительность (секунды)
▶ Просмотр и прослушивание
Видео-отклик проигрывается до конца, затем видео продолжается. Для картинки и значка по умолчанию задайте длительность в секундах.
Сначала откройте видео
Заголовок
Ваш вопрос?
Ответ 1
Ответ 2
(без текста)
Карточка
Вопрос
Время плеера
Откройте видео, чтобы начать.
Остановите видео там, где нужен вопрос, и нажмите «+ Вопрос здесь». Можно также добавить карточку с картинкой и текстом. Нажатие на остановку в списке или на точку на шкале времени открывает её для редактирования.
Дублировать
Удалить
Время остановки
Вопрос
Дополнительный текст
Необязательно
Картинка
Заменить
Выбрать картинку
Положение картинки
Над текстом
Фон карточки (текст поверх)
На весь экран за карточкой
Текст кнопки
Ответы
Ответ
Правильный ответ
После выбора: автоматически
Продолжить видео
Попробовать снова
Перейти к другому фрагменту…
Перейти ко времени
+ Ответ
«Автоматически»: правильный ответ продолжает видео, а неправильный даёт попробовать снова. «Перейти к другому фрагменту» отправляет ко времени, которое вы выберете, например назад к объяснению. Чтобы выбрать время, перемотайте видео в нужное место и нажмите «Время плеера».
Особое оформление для этой остановки
Вернуться к общему оформлению
Браузер не может воспроизвести это видео. Файл всё равно будет сохранён как есть.
▶ Проверка
■ Назад к редактированию
Есть несохранённые изменения. Всё равно открыть другой файл?
-
-
Сохранение…
-
-
Прямое сохранение не удалось, файл будет скачан
-
Воспроизвести
Воспроизвести / Пауза (Пробел)
Нажмите или перетащите для перемотки
Без звука (M)
Громкость
Во весь экран (F или F11)
Открыть файл
Перетащите сюда файл
или нажмите, чтобы выбрать
Видео показывается в исходном качестве, без перекодирования
Название видео
На секунду назад
На кадр назад
На кадр вперёд
На секунду вперёд
Нажмите для перемотки видео
Открыть видео или mp4int
Сохранить
Сохранить как
Перетащите сюда видео (или существующий файл
) или нажмите, чтобы выбрать
Видео сохраняется внутри файла как есть, без перекодирования и без потери качества
+ Вопрос здесь
+ Карточка с картинкой/текстом здесь
Оформление
Отклик и звуки`;
P.ru = ["Остановок: $1", "Вы правильно ответили с первой попытки на $1 из $2 вопросов", "Загружено шрифтов с компьютера: $1", "Сохранено: ", "Не удалось сохранить: ", "Сохранение… $1%", "Вопросов без отмеченного правильного ответа: $1. Всё равно сохранить?", "Файл скачан в папку «Загрузки»: ", "Ответ $1"];

L.ar = `صحيح!
غير صحيح
هذا ليس ملف mp4int صالحًا
ملف mp4int تالف
متابعة
تعذّر فتح الملف
التوقفات
فيديو عادي
المتصفح لا يستطيع تشغيل الفيديو الموجود في الملف (قد يكون ترميزه غير مدعوم على هذا الحاسوب)
انتهى الفيديو
-
-
-
مشاهدة من جديد
هكذا سيظهر السؤال في الفيديو
الإجابة الأولى
الإجابة الثانية
الإجابة الثالثة
تم حفظ الخط، لكن المتصفح لم يتمكن من تحميله
هذا المتصفح لا يتيح الوصول إلى خطوط الحاسوب. يمكنك رفع ملف خط بدلًا من ذلك.
-
-
لم يُمنح الإذن بقراءة خطوط الحاسوب
الخطوط داخل الملف
خطوط شائعة
خطوط الحاسوب
الحالي
الخط
حجم النص
لون النص
ظل النص
المحاذاة
الوسط
جهة البداية
جهة النهاية
اتجاه الكتابة
من اليمين إلى اليسار (العبرية)
من اليسار إلى اليمين
لون البطاقة
عتامة البطاقة
زوايا مستديرة
لون الأزرار
نص الأزرار
لون الإطار
تعتيم الخلفية
تمويه الخلفية
تصميم عام لكل التوقفات
الخطوط
رفع ملف خط
خطوط الحاسوب
الخط الذي ترفعه أو تختاره من قائمة "خطوط الحاسوب" يُحفظ داخل ملف mp4int، ولذلك يظهر بالشكل نفسه على أي حاسوب. الخطوط من قائمة "خطوط شائعة" لا تُحفظ في الملف.
إعادة التصميم الافتراضي
عند الإجابة الصحيحة
عند الخطأ
النص
الصوت
الصوت الافتراضي
بدون صوت
صوت خاص بي…
العلامة الافتراضية
صورة أو فيديو
اختيار
إزالة
المدة (بالثواني)
▶ معاينة وتشغيل
فيديو التعليق يُشغَّل حتى النهاية ثم يستمر الفيديو. للصورة وللعلامة الافتراضية تُحدَّد المدة بالثواني.
افتح فيديو أولًا
العنوان
سؤالك؟
إجابة 1
إجابة 2
(بدون نص)
بطاقة
سؤال
وقت المشغّل
افتح فيديو للبدء.
أوقف الفيديو في المكان الذي تريد فيه سؤالًا واضغط على "+ سؤال هنا". يمكن أيضًا إضافة بطاقة مع صورة ونص. الضغط على توقف في القائمة أو على الدائرة في شريط الزمن يفتحه للتعديل.
تكرار
حذف
وقت التوقف
السؤال
نص إضافي
اختياري
صورة
استبدال
اختيار صورة
موضع الصورة
فوق النص
خلفية البطاقة (يُكتب فوقها)
ملء الشاشة خلف البطاقة
نص الزر
الإجابات
إجابة
إجابة صحيحة
بعد الاختيار: تلقائي
متابعة الفيديو
المحاولة مجددًا
الانتقال إلى مقطع آخر…
الانتقال إلى الوقت
+ إجابة
"تلقائي": الإجابة الصحيحة تتابع الفيديو، والإجابة الخاطئة تتيح المحاولة مجددًا. "الانتقال إلى مقطع آخر" ينقل إلى الوقت الذي تختاره، مثل العودة إلى الشرح. لاختيار وقت، انتقل في الفيديو إلى المكان المطلوب واضغط "وقت المشغّل".
تصميم خاص لهذا التوقف
العودة إلى التصميم العام
المتصفح لا يستطيع تشغيل هذا الفيديو. سيُحفظ الملف كما هو.
▶ تجربة
■ العودة إلى التعديل
توجد تغييرات غير محفوظة. فتح ملف آخر على أي حال؟
-
-
جارٍ الحفظ…
-
-
فشل الحفظ المباشر، سيتم تنزيل الملف بدلًا من ذلك
-
تشغيل
تشغيل / إيقاف (مسافة)
اضغط أو اسحب للانتقال
كتم الصوت (M)
مستوى الصوت
ملء الشاشة (F أو F11)
فتح ملف
اسحب إلى هنا ملف
أو اضغط لاختيار ملف
يُعرض الفيديو بجودته الأصلية، بدون إعادة ترميز
اسم الفيديو
ثانية إلى الخلف
إطار إلى الخلف
إطار إلى الأمام
ثانية إلى الأمام
اضغط للانتقال في الفيديو
فتح فيديو أو mp4int
حفظ
حفظ باسم
اسحب إلى هنا فيديو (أو ملف
موجود) أو اضغط للاختيار
يُحفظ الفيديو داخل الملف كما هو، بدون إعادة ترميز وبدون فقدان الجودة
+ سؤال هنا
+ بطاقة صورة/نص هنا
التصميم
التعليقات والأصوات`;
P.ar = ["$1 توقفات", "أجبت إجابة صحيحة من المحاولة الأولى على $1 من $2 أسئلة", "تم تحميل $1 خطوط من الحاسوب", "تم الحفظ: ", "فشل الحفظ: ", "جارٍ الحفظ… $1%", "يوجد $1 أسئلة لم تُحدَّد فيها إجابة صحيحة. الحفظ على أي حال؟", "تم تنزيل الملف إلى مجلد التنزيلات: ", "إجابة $1"];

const NAMES = { en: "English", he: "עברית", ar: "العربية", es: "Español", fr: "Français", ru: "Русский" };
const dict = {};
for (const lang of Object.keys(L)) {
  const lines = L[lang].split("\n");
  if (lines.length !== keys.length) throw new Error(lang + ": " + lines.length + " lines, expected " + keys.length);
  if (P[lang].length !== PATTERNS.length) throw new Error(lang + ": patterns");
  dict[lang] = {};
  lines.forEach((line, i) => { if (line !== "-") dict[lang][keys[i]] = line; });
}

const runtime = fs.readFileSync(path.join(__dirname, "i18n-runtime.js"), "utf8");
const out = "// Generated by tools/i18n-gen.js - do not edit by hand.\n" +
  "window.MP4INT_I18N = " + JSON.stringify({ names: NAMES, dict: dict, patterns: PATTERNS, patternText: P }) + ";\n" + runtime;
fs.writeFileSync(path.join(__dirname, "..", "src", "i18n.js"), out);
console.log("src/i18n.js", (out.length / 1024).toFixed(0) + " KB", Object.keys(dict).join(", "));
