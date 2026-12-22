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

// strings added later: Hebrew -> en, es, fr, ru, ar
const EXTRA = {
  "סוף המצגת": ["End of presentation","Fin de la presentación","Fin de la présentation","Конец презентации","نهاية العرض"],
  "חזרה למצגת": ["Back to the presentation","Volver a la presentación","Retour à la présentation","Вернуться к презентации","العودة إلى العرض"],
  "למצגת הבאה": ["Next presentation","Siguiente presentación","Présentation suivante","Следующая презентация","العرض التالي"],
  "סיום": ["Finish","Finalizar","Terminer","Завершить","إنهاء"],
  "להמשיך בסרטון": ["Continue the video","Continuar el vídeo","Continuer la vidéo","Продолжить видео","متابعة الفيديو"],
  "רווח להמשך · חץ אחורה לחזרה למצגת": ["Space to continue · Back arrow to return to the presentation","Espacio para continuar · Flecha atrás para volver a la presentación","Espace pour continuer · Flèche arrière pour revenir à la présentation","Пробел — продолжить · Стрелка назад — вернуться к презентации","مسافة للمتابعة · سهم الرجوع للعودة إلى العرض"],
  "סיום המצגת": ["End presentation","Terminar presentación","Terminer la présentation","Завершить презентацию","إنهاء العرض"],
  "הטעינה לוקחת יותר זמן מהרגיל": ["Loading is taking longer than usual","La carga está tardando más de lo normal","Le chargement est plus long que d'habitude","Загрузка идёт дольше обычного","يستغرق التحميل وقتًا أطول من المعتاد"],
  "מצגות": ["Presentations","Presentaciones","Présentations","Презентации","العروض"],
  "הדביקו קישור שיתוף למצגת (Gamma, Google Slides, Canva, Prezi, PowerPoint ועוד). המצגת עצמה נפתחת בתוך הנגן, באמצע הסרטון או אחריו, עם הפונטים, האפקטים והמעברים שלה.": ["Paste a share link to a presentation (Gamma, Google Slides, Canva, Prezi, PowerPoint and more). The presentation itself opens inside the player, in the middle of the video or after it, with its own fonts, effects and transitions.","Pega un enlace para compartir una presentación (Gamma, Google Slides, Canva, Prezi, PowerPoint y más). La presentación se abre dentro del reproductor, en mitad del vídeo o después, con sus propias fuentes, efectos y transiciones.","Collez le lien de partage d'une présentation (Gamma, Google Slides, Canva, Prezi, PowerPoint et autres). La présentation s'ouvre dans le lecteur, au milieu de la vidéo ou après, avec ses polices, effets et transitions.","Вставьте ссылку на презентацию (Gamma, Google Slides, Canva, Prezi, PowerPoint и др.). Она откроется прямо в плеере, посреди видео или после него, со своими шрифтами, эффектами и переходами.","الصقوا رابط مشاركة لعرض تقديمي (Gamma وGoogle Slides وCanva وPrezi وPowerPoint وغيرها). يُفتح العرض نفسه داخل المشغّل، في منتصف الفيديو أو بعده، بخطوطه وتأثيراته وانتقالاته."],
  "או קובץ PowerPoint": ["or a PowerPoint file","o un archivo PowerPoint","ou un fichier PowerPoint","или файл PowerPoint","أو ملف PowerPoint"],
  "מתי להציג": ["When to show","Cuándo mostrar","Quand l'afficher","Когда показать","متى يُعرض"],
  "אחרי הסרטון": ["After the video","Después del vídeo","Après la vidéo","После видео","بعد الفيديو"],
  "באמצע הסרטון": ["During the video","Durante el vídeo","Pendant la vidéo","Во время видео","أثناء الفيديو"],
  "זמן ההצגה": ["Show at","Mostrar en","Afficher à","Время показа","وقت العرض"],
  "+ מצגת כאן": ["+ Presentation here","+ Presentación aquí","+ Présentation ici","+ Презентация здесь","+ عرض هنا"],
  "העצירות והמצגות שהיו בחלק שנמחק נמחקו איתו. אפשר להחזיר עם ביטול (Ctrl+Z)": ["The stops and presentations in the deleted part were deleted with it. Undo (Ctrl+Z) brings them back","Las paradas y presentaciones de la parte eliminada se eliminaron con ella. Deshacer (Ctrl+Z) las recupera","Les arrêts et présentations de la partie supprimée ont été supprimés avec elle. Annuler (Ctrl+Z) les rétablit","Остановки и презентации из удалённой части удалены вместе с ней. Отмена (Ctrl+Z) вернёт их","حُذفت التوقفات والعروض الموجودة في الجزء المحذوف معه. يمكن استعادتها بالتراجع (Ctrl+Z)"],
  "אי אפשר לחתוך ממש בקצה של קטע": ["Cannot cut at the very edge of a clip","No se puede cortar justo en el borde de un clip","Impossible de couper au bord même d'un clip","Нельзя резать на самом краю фрагмента","لا يمكن القص عند حافة المقطع تمامًا"],
  "זה הקטע היחיד. כדי למחוק חלק ממנו קודם חותכים": ["This is the only clip. To delete part of it, cut it first","Es el único clip. Para eliminar una parte, córtalo primero","C'est le seul clip. Pour en supprimer une partie, coupez-le d'abord","Это единственный фрагмент. Чтобы удалить часть, сначала разрежьте его","هذا هو المقطع الوحيد. لحذف جزء منه يجب قصّه أولًا"],
  "קובץ mp4int פותחים בכפתור הפתיחה, אי אפשר להוסיף אותו כקטע": ["An mp4int file cannot be added as a clip. Use the Open button","Un archivo mp4int no se puede añadir como clip. Usa el botón Abrir","Un fichier mp4int ne peut pas être ajouté comme clip. Utilisez le bouton Ouvrir","Файл mp4int нельзя добавить как фрагмент. Используйте кнопку открытия","لا يمكن إضافة ملف mp4int كمقطع. استخدموا زر الفتح"],
  "אי אפשר לנגן את הקובץ הזה במחשב, ולכן הוא לא נוסף": ["This computer cannot play this file, so it was not added","Este ordenador no puede reproducir el archivo, por lo que no se añadió","Cet ordinateur ne peut pas lire ce fichier, il n'a donc pas été ajouté","Этот компьютер не может воспроизвести файл, поэтому он не добавлен","لا يستطيع هذا الحاسوب تشغيل الملف، لذلك لم تتم إضافته"],
  "ביטול (Ctrl+Z)": ["Undo (Ctrl+Z)","Deshacer (Ctrl+Z)","Annuler (Ctrl+Z)","Отменить (Ctrl+Z)","تراجع (Ctrl+Z)"],
  "ביצוע שוב (Ctrl+Y)": ["Redo (Ctrl+Y)","Rehacer (Ctrl+Y)","Rétablir (Ctrl+Y)","Повторить (Ctrl+Y)","إعادة (Ctrl+Y)"],
  "חיתוך כאן": ["Cut here","Cortar aquí","Couper ici","Разрезать здесь","قص هنا"],
  "חיתוך הקטע במקום שבו הנגן עומד (S)": ["Cut the clip at the playhead (S)","Cortar el clip en el cabezal (S)","Couper le clip à la tête de lecture (S)","Разрезать фрагмент в текущей позиции (S)","قص المقطع عند موضع التشغيل (S)"],
  "מחיקת מה שלפני": ["Delete before","Eliminar lo anterior","Supprimer avant","Удалить до","حذف ما قبل"],
  "מוחק מתחילת הקטע ועד המקום שבו הנגן עומד": ["Deletes from the start of the clip to the playhead","Elimina desde el inicio del clip hasta el cabezal","Supprime du début du clip à la tête de lecture","Удаляет от начала фрагмента до текущей позиции","يحذف من بداية المقطع حتى موضع التشغيل"],
  "מחיקת מה שאחרי": ["Delete after","Eliminar lo posterior","Supprimer après","Удалить после","حذف ما بعد"],
  "מוחק מהמקום שבו הנגן עומד ועד סוף הקטע": ["Deletes from the playhead to the end of the clip","Elimina desde el cabezal hasta el final del clip","Supprime de la tête de lecture à la fin du clip","Удаляет от текущей позиции до конца фрагмента","يحذف من موضع التشغيل حتى نهاية المقطع"],
  "מחיקת הקטע": ["Delete clip","Eliminar clip","Supprimer le clip","Удалить фрагмент","حذف المقطع"],
  "מחיקת הקטע המסומן (Delete)": ["Delete the selected clip (Delete)","Eliminar el clip seleccionado (Supr)","Supprimer le clip sélectionné (Suppr)","Удалить выбранный фрагмент (Delete)","حذف المقطع المحدد (Delete)"],
  "הזזת הקטע אחורה": ["Move the clip earlier","Mover el clip antes","Déplacer le clip avant","Переместить фрагмент раньше","نقل المقطع إلى الخلف"],
  "הזזת הקטע קדימה": ["Move the clip later","Mover el clip después","Déplacer le clip après","Переместить фрагмент позже","نقل المقطع إلى الأمام"],
  "+ הוספת סרטון": ["+ Add video","+ Añadir vídeo","+ Ajouter une vidéo","+ Добавить видео","+ إضافة فيديو"],
  "הוספת סרטון אחרי הקטע המסומן, או בסוף": ["Adds a video after the selected clip, or at the end","Añade un vídeo después del clip seleccionado, o al final","Ajoute une vidéo après le clip sélectionné, ou à la fin","Добавляет видео после выбранного фрагмента или в конец","يضيف فيديو بعد المقطع المحدد أو في النهاية"],
  "הגדלת ציר הזמן": ["Timeline zoom","Zoom de la línea de tiempo","Zoom de la chronologie","Масштаб шкалы времени","تكبير الخط الزمني"],
  "קובץ המצגת חסר": ["The presentation file is missing", "Falta el archivo de la presentación", "Le fichier de présentation est manquant", "Файл презентации отсутствует", "ملف العرض مفقود"],
  "הדפדפן לא יכול להציג קובץ PowerPoint. אפשר להוריד אותו, או לפתוח את הסרטון בתוכנת Interactive MP4 Player.": ["The browser cannot show a PowerPoint file. You can download it, or open the video in the Interactive MP4 Player program.", "El navegador no puede mostrar un archivo de PowerPoint. Puedes descargarlo o abrir el vídeo en el programa Interactive MP4 Player.", "Le navigateur ne peut pas afficher un fichier PowerPoint. Vous pouvez le télécharger ou ouvrir la vidéo dans le programme Interactive MP4 Player.", "Браузер не может показать файл PowerPoint. Его можно скачать или открыть видео в программе Interactive MP4 Player.", "لا يستطيع المتصفح عرض ملف PowerPoint. يمكنك تنزيله أو فتح الفيديو في برنامج Interactive MP4 Player."],
  "הורדת המצגת": ["Download presentation", "Descargar presentación", "Télécharger la présentation", "Скачать презентацию", "تنزيل العرض"],
  "המצגת מכילה מאקרו ולכן לא נפתחה": ["The presentation contains macros, so it was not opened", "La presentación contiene macros, por eso no se abrió", "La présentation contient des macros, elle n'a donc pas été ouverte", "Презентация содержит макросы, поэтому не была открыта", "يحتوي العرض على وحدات ماكرو ولذلك لم يُفتح"],
  "לא נמצאה במחשב תוכנה שמציגה PowerPoint": ["No program that shows PowerPoint files was found on this computer", "No se encontró en el ordenador ningún programa que muestre PowerPoint", "Aucun programme affichant les fichiers PowerPoint n'a été trouvé sur cet ordinateur", "На компьютере не найдена программа для показа PowerPoint", "لم يُعثر على برنامج يعرض ملفات PowerPoint على هذا الحاسوب"],
  "המצגת נפתחה ב-PowerPoint. בסיום חזרו לכאן.": ["The presentation opened in PowerPoint. Come back here when it ends.", "La presentación se abrió en PowerPoint. Vuelve aquí al terminar.", "La présentation s'est ouverte dans PowerPoint. Revenez ici à la fin.", "Презентация открыта в PowerPoint. По окончании вернитесь сюда.", "فُتح العرض في PowerPoint. عُد إلى هنا عند الانتهاء."],
  "הצגה שוב": ["Show again", "Mostrar de nuevo", "Afficher à nouveau", "Показать снова", "عرض مرة أخرى"],
  "לא הצלחתי לפתוח את המצגת": ["Could not open the presentation", "No se pudo abrir la presentación", "Impossible d'ouvrir la présentation", "Не удалось открыть презентацию", "تعذّر فتح العرض"],
  "+ העלאת קובץ PowerPoint": ["+ Upload PowerPoint file", "+ Subir archivo de PowerPoint", "+ Importer un fichier PowerPoint", "+ Загрузить файл PowerPoint", "+ رفع ملف PowerPoint"],
  "אפשר להעלות קובץ pptx או ppsx": ["You can upload a pptx or ppsx file", "Puedes subir un archivo pptx o ppsx", "Vous pouvez importer un fichier pptx ou ppsx", "Можно загрузить файл pptx или ppsx", "يمكن رفع ملف pptx أو ppsx"],
  "קובץ PowerPoint נשמר בתוך קובץ ה-mp4int ומוצג במצב מצגת ב-PowerPoint שבמחשב, עם כל האפקטים והמעברים, גם בלי אינטרנט.": ["A PowerPoint file is saved inside the mp4int file and runs as a slide show in this computer's PowerPoint, with all its effects and transitions, even without internet.", "Un archivo de PowerPoint se guarda dentro del archivo mp4int y se muestra como presentación en el PowerPoint del ordenador, con todos sus efectos y transiciones, incluso sin internet.", "Un fichier PowerPoint est enregistré dans le fichier mp4int et s'affiche en diaporama dans le PowerPoint de l'ordinateur, avec tous ses effets et transitions, même sans internet.", "Файл PowerPoint сохраняется внутри файла mp4int и показывается в PowerPoint на компьютере со всеми эффектами и переходами, даже без интернета.", "يُحفظ ملف PowerPoint داخل ملف mp4int ويُعرض كعرض شرائح في PowerPoint على الحاسوب بكل المؤثرات والانتقالات، حتى بدون إنترنت."],
  "המצגת הקודמת": ["Previous presentation", "Presentación anterior", "Présentation précédente", "Предыдущая презентация", "العرض السابق"],
  "המצגת הבאה": ["Next presentation", "Presentación siguiente", "Présentation suivante", "Следующая презентация", "العرض التالي"],
  "טעינה מחדש": ["Reload", "Recargar", "Recharger", "Загрузить заново", "إعادة التحميل"],
  "פתיחה בדפדפן": ["Open in browser", "Abrir en el navegador", "Ouvrir dans le navigateur", "Открыть в браузере", "فتح في المتصفح"],
  "מסך מלא": ["Full screen", "Pantalla completa", "Plein écran", "Во весь экран", "ملء الشاشة"],
  "סגירת המצגת": ["Close presentation", "Cerrar presentación", "Fermer la présentation", "Закрыть презентацию", "إغلاق العرض"],
  "פתיחת המצגת": ["Open presentation", "Abrir presentación", "Ouvrir la présentation", "Открыть презентацию", "فتح العرض"],
  "טוען את המצגת…": ["Loading the presentation…", "Cargando la presentación…", "Chargement de la présentation…", "Загрузка презентации…", "جارٍ تحميل العرض…"],
  "אי אפשר לטעון את המצגת. בדקו שיש חיבור לאינטרנט ולחצו \"טעינה מחדש\".": ["The presentation could not be loaded. Check the internet connection and click \"Reload\".", "No se pudo cargar la presentación. Comprueba la conexión a internet y haz clic en \"Recargar\".", "Impossible de charger la présentation. Vérifiez la connexion internet et cliquez sur « Recharger ».", "Не удалось загрузить презентацию. Проверьте подключение к интернету и нажмите «Загрузить заново».", "تعذّر تحميل العرض. تحقق من الاتصال بالإنترنت واضغط \"إعادة التحميل\"."],
  "מצגת": ["Presentation", "Presentación", "Présentation", "Презентация", "عرض"],
  "מצגת בסוף הסרטון": ["Presentation at the end of the video", "Presentación al final del vídeo", "Présentation à la fin de la vidéo", "Презентация в конце видео", "عرض تقديمي في نهاية الفيديو"],
  "הדביקו קישור שיתוף למצגת (Gamma, Google Slides, Canva, Prezi, PowerPoint ועוד). כשהסרטון נגמר המצגת עצמה נפתחת בתוך הנגן, עם הפונטים, האפקטים והמעברים שלה.": ["Paste a share link to a presentation (Gamma, Google Slides, Canva, Prezi, PowerPoint and more). When the video ends, the presentation itself opens inside the player, with its own fonts, effects and transitions.", "Pega un enlace para compartir una presentación (Gamma, Google Slides, Canva, Prezi, PowerPoint y más). Cuando termina el vídeo, la propia presentación se abre dentro del reproductor, con sus fuentes, efectos y transiciones.", "Collez un lien de partage vers une présentation (Gamma, Google Slides, Canva, Prezi, PowerPoint, etc.). À la fin de la vidéo, la présentation elle-même s'ouvre dans le lecteur, avec ses polices, effets et transitions.", "Вставьте ссылку на презентацию (Gamma, Google Slides, Canva, Prezi, PowerPoint и другие). Когда видео закончится, сама презентация откроется в плеере со своими шрифтами, эффектами и переходами.", "الصق رابط مشاركة لعرض تقديمي (Gamma وGoogle Slides وCanva وPrezi وPowerPoint وغيرها). عند انتهاء الفيديو يُفتح العرض نفسه داخل المشغّل بخطوطه ومؤثراته وانتقالاته."],
  "התנתקות ומחיקת החשבון": ["Sign out and remove account", "Cerrar sesión y quitar la cuenta", "Se déconnecter et supprimer le compte", "Выйти и удалить аккаунт", "تسجيل الخروج وإزالة الحساب"],
  "להתנתק ולמחוק מהמחשב את החשבונות שנשמרו לדפי אינטרנט?": ["Sign out and remove the accounts saved for web pages from this computer?", "¿Cerrar sesión y quitar de este ordenador las cuentas guardadas para páginas web?", "Se déconnecter et supprimer de cet ordinateur les comptes enregistrés pour les pages web ?", "Выйти и удалить с этого компьютера аккаунты, сохранённые для веб-страниц?", "تسجيل الخروج وإزالة الحسابات المحفوظة لصفحات الويب من هذا الحاسوب؟"],
  "דף אינטרנט שומר את הכניסה לחשבון במחשב הזה, כדי שלא תצטרכו להתחבר בכל פעם. הכפתור \"התנתקות ומחיקת החשבון\" שבסרגל מוחק אותה.": ["A web page keeps its sign-in on this computer, so you do not have to sign in every time. The \"Sign out and remove account\" button in the bar removes it.", "Una página web guarda el inicio de sesión en este ordenador para que no tengas que iniciar sesión cada vez. El botón \"Cerrar sesión y quitar la cuenta\" de la barra lo elimina.", "Une page web conserve la connexion sur cet ordinateur pour ne pas avoir à se reconnecter à chaque fois. Le bouton « Se déconnecter et supprimer le compte » de la barre la supprime.", "Веб-страница сохраняет вход на этом компьютере, чтобы не входить каждый раз. Кнопка «Выйти и удалить аккаунт» на панели удаляет его.", "تحتفظ صفحة الويب بتسجيل الدخول على هذا الحاسوب حتى لا تضطر لتسجيل الدخول كل مرة. زر \"تسجيل الخروج وإزالة الحساب\" في الشريط يزيله."],
  "סגירה והמשך": ["Close and continue", "Cerrar y continuar", "Fermer et continuer", "Закрыть и продолжить", "إغلاق ومتابعة"],
  "אי אפשר לטעון את הדף. בדקו שיש חיבור לאינטרנט ולחצו \"טעינה מחדש\".": ["The page could not be loaded. Check the internet connection and click \"Reload\".", "No se pudo cargar la página. Comprueba la conexión a internet y haz clic en \"Recargar\".", "Impossible de charger la page. Vérifiez la connexion internet et cliquez sur « Recharger ».", "Не удалось загрузить страницу. Проверьте подключение к интернету и нажмите «Загрузить заново».", "تعذّر تحميل الصفحة. تحقق من الاتصال بالإنترنت واضغط \"إعادة التحميل\"."],
  "דף אינטרנט": ["Web page", "Página web", "Page web", "Веб-страница", "صفحة ويب"],
  "▶ תצוגת הדף": ["▶ Preview page", "▶ Ver página", "▶ Aperçu de la page", "▶ Просмотр страницы", "▶ معاينة الصفحة"],
  "+ הוספת דף אינטרנט": ["+ Add web page", "+ Añadir página web", "+ Ajouter une page web", "+ Добавить веб-страницу", "+ إضافة صفحة ويب"],
  "דף אינטרנט הוא כל קישור שנפתח בדפדפן, למשל חידון Kahoot. הוא נפתח בתוך הנגן, באמצע הסרטון או אחריו, והסרטון ממשיך כשסוגרים אותו.": ["A web page is any link that opens in a browser, such as a Kahoot quiz. It opens inside the player, in the middle of the video or after it, and the video continues when you close it.", "Una página web es cualquier enlace que se abre en un navegador, por ejemplo un cuestionario de Kahoot. Se abre dentro del reproductor, en medio del vídeo o después, y el vídeo continúa al cerrarla.", "Une page web est n'importe quel lien qui s'ouvre dans un navigateur, par exemple un quiz Kahoot. Elle s'ouvre dans le lecteur, au milieu de la vidéo ou après, et la vidéo reprend quand on la ferme.", "Веб-страница — это любая ссылка, которая открывается в браузере, например викторина Kahoot. Она открывается в плеере, посреди видео или после него, и видео продолжается после её закрытия.", "صفحة الويب هي أي رابط يُفتح في المتصفح، مثل اختبار Kahoot. تُفتح داخل المشغّل، في منتصف الفيديو أو بعده، ويستمر الفيديو عند إغلاقها."],
  "זה לא קישור תקין": ["This is not a valid link", "Este no es un enlace válido", "Ce lien n'est pas valide", "Это некорректная ссылка", "هذا ليس رابطًا صالحًا"],
  "קישור": ["Link", "Enlace", "Lien", "Ссылка", "رابط"],
  "שם (לא חובה)": ["Name (optional)", "Nombre (opcional)", "Nom (facultatif)", "Название (необязательно)", "الاسم (اختياري)"],
  "▶ תצוגת המצגת": ["▶ Preview presentation", "▶ Ver presentación", "▶ Aperçu de la présentation", "▶ Просмотр презентации", "▶ معاينة العرض"],
  "למעלה": ["Move up", "Subir", "Monter", "Выше", "إلى الأعلى"],
  "+ הוספת קישור": ["+ Add link", "+ Añadir enlace", "+ Ajouter un lien", "+ Добавить ссылку", "+ إضافة رابط"],
  "מצגת מקישור נטענת מהאתר שלה, ולכן צריך אינטרנט בזמן ההצגה. ודאו שהשיתוף שלה פתוח לכל מי שיש לו את הקישור.": ["A presentation from a link loads from its own site, so an internet connection is needed while showing it. Make sure it is shared with anyone who has the link.", "La presentación se carga desde su propio sitio, así que hace falta internet al mostrarla. Asegúrate de que esté compartida con cualquiera que tenga el enlace.", "La présentation est chargée depuis son propre site : une connexion internet est nécessaire pendant la projection. Vérifiez qu'elle est partagée avec toute personne disposant du lien.", "Презентация загружается со своего сайта, поэтому при показе нужен интернет. Убедитесь, что доступ открыт всем, у кого есть ссылка.", "يُحمَّل العرض من موقعه، لذلك يلزم اتصال بالإنترنت أثناء العرض. تأكد من أن مشاركته مفتوحة لكل من لديه الرابط."],
  "יש קישור למצגת שאינו תקין ולכן לא יוצג. לשמור בכל זאת?": ["A presentation link is not valid and will not be shown. Save anyway?", "Un enlace de presentación no es válido y no se mostrará. ¿Guardar de todos modos?", "Un lien de présentation n'est pas valide et ne sera pas affiché. Enregistrer quand même ?", "Одна из ссылок на презентацию некорректна и не будет показана. Всё равно сохранить?", "أحد روابط العروض غير صالح ولن يُعرض. الحفظ على أي حال؟"],
};

const NAMES = { en: "English", he: "עברית", ar: "العربية", es: "Español", fr: "Français", ru: "Русский" };
const dict = {};
for (const lang of Object.keys(L)) {
  const lines = L[lang].split("\n");
  if (lines.length !== keys.length) throw new Error(lang + ": " + lines.length + " lines, expected " + keys.length);
  if (P[lang].length !== PATTERNS.length) throw new Error(lang + ": patterns");
  dict[lang] = {};
  lines.forEach((line, i) => { if (line !== "-") dict[lang][keys[i]] = line; });
  for (const he of Object.keys(EXTRA)) dict[lang][he] = EXTRA[he][["en", "es", "fr", "ru", "ar"].indexOf(lang)];
}

const runtime = fs.readFileSync(path.join(__dirname, "i18n-runtime.js"), "utf8");
const out = "// Generated by tools/i18n-gen.js - do not edit by hand.\n" +
  "window.MP4INT_I18N = " + JSON.stringify({ names: NAMES, dict: dict, patterns: PATTERNS, patternText: P }) + ";\n" + runtime;
fs.writeFileSync(path.join(__dirname, "..", "src", "i18n.js"), out);
console.log("src/i18n.js", (out.length / 1024).toFixed(0) + " KB", Object.keys(dict).join(", "));
