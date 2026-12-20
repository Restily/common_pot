// Every text of the site: [English, Russian].
export const WORDS = {
  brand: ['Common Pot', 'Общий котёл'],
  footer: [
    'This is a trial version on the Zcash test network. Its coins (TAZ) are free and worth nothing.',
    'Это пробная версия в тестовой сети Zcash. Её монеты (TAZ) бесплатные и ничего не стоят.',
  ],
  'test-wallet': ['Test wallet', 'Тестовый кошелёк'],
  source: ['Source code', 'Исходный код'],

  // Home
  headline: ['Chip in together and see where the money goes.', 'Скидывайтесь вместе и смотрите, куда уходят деньги.'],
  lead: [
    'For trips, gifts and anything you pay for as a group. Everyone who chips in sees all payments. Nobody else can.',
    'Для поездок, подарков и всего, за что платят вскладчину. Все платежи видит каждый, кто скинулся, и больше никто.',
  ],
  'start-fund': ['Start a fund', 'Начать сбор'],
  'no-sign-up': ['No sign-up. You get a link, and that link is your fund.', 'Без регистрации. Вы получите ссылку, она и есть ваш сбор.'],
  'your-funds': ['Your funds', 'Ваши сборы'],
  'your-funds-note': ['Remembered in this browser only. On another device, open your link.', 'Запомнены только в этом браузере. На другом устройстве откройте свою ссылку.'],
  'role-organizer': ['You organize', 'Вы организатор'],
  'role-member': ['You are a member', 'Вы участник'],
  forget: ['Remove from this list', 'Убрать из списка'],
  'forget-title': ['Remove this fund from the list?', 'Убрать этот сбор из списка?'],
  'forget-organizer': [
    'The money stays in the fund, but only your control link can open it. Make sure you have saved the link.',
    'Деньги останутся в сборе, но открыть его сможет только ваша ссылка управления. Проверьте, что она сохранена.',
  ],
  'forget-member': ['You can open it again with your link.', 'Его можно снова открыть по вашей ссылке.'],
  'have-link': ['Have a link? Paste it here', 'Есть ссылка? Вставьте её сюда'],
  'open-link': ['Open', 'Открыть'],
  how: ['How it works', 'Как это работает'],
  'how-1': ['Say what you are collecting for', 'Скажите, на что собираете'],
  'how-1-more': ['Set the total and the date, and list who is in.', 'Укажите сумму, срок и кто участвует.'],
  'how-2': ['Send everyone their link', 'Отправьте каждому его ссылку'],
  'how-2-more': ['They open it, scan a code with a Zcash wallet and pay.', 'Человек открывает её, сканирует код кошельком Zcash и платит.'],
  'how-3': ['Spend in the open', 'Тратьте открыто'],
  'how-3-more': [
    'Each payment carries a reason everyone can read. If the total is not reached in time, the organizer sends the money back.',
    'У каждой траты есть причина, которую видят все. Если сумма к сроку не собрана, организатор возвращает деньги.',
  ],
  examples: ['Look inside a real one', 'Загляните в настоящий сбор'],
  'examples-note': ['Three funds with real payments on the test network. Your browser reads them from the network as you open them.', 'Три сбора с настоящими платежами в тестовой сети. Браузер прочитает их прямо из сети, когда вы их откроете.'],
  'example-honest': ['Reached its goal, and the spending adds up.', 'Сумма собрана, траты сходятся.'],
  'example-refunded': ['Missed its goal, so everyone got their money back.', 'Сумма не собрана, всем вернули деньги.'],
  'example-dishonest': ['The organizer took money without saying why. See how it shows.', 'Организатор взял деньги и не сказал зачем. Посмотрите, как это видно.'],
  'who-sees': ['Who sees what', 'Кто что видит'],
  'sees-members': ['Members', 'Участники'],
  'sees-members-more': ['Every amount and every reason. Members are numbered, so the page does not say who gave how much.', 'Все суммы и все причины. Участники под номерами, поэтому страница не говорит, кто сколько дал.'],
  'sees-organizer': ['The organizer', 'Организатор'],
  'sees-organizer-more': ['All of that, with names. The organizer also holds the money: members can catch a theft, but cannot stop it.', 'То же самое, но с именами. Деньги хранит организатор: участники заметят кражу, но не смогут ей помешать.'],
  'sees-others': ['Everyone else', 'Все остальные'],
  'sees-others-more': ['That some transaction took place. No names, amounts or reasons.', 'Что какой-то перевод состоялся. Ни имён, ни сумм, ни причин.'],
  'sees-site': ['This site', 'Этот сайт'],
  'sees-site-more': ['Nothing about your funds. Links and keys stay in your browser.', 'Ничего о ваших сборах. Ссылки и ключи остаются в вашем браузере.'],

  // New fund
  'new-title': ['What are you collecting for?', 'На что собираете?'],
  'new-title-example': ['Trip to Burabay', 'Поездка в Бурабай'],
  'new-goal': ['How much in total, TAZ?', 'Сколько нужно всего, TAZ?'],
  'new-deadline': ['Until when?', 'До какого срока?'],
  'in-a-day': ['A day', 'День'],
  'in-a-week': ['A week', 'Неделя'],
  'in-a-month': ['A month', 'Месяц'],
  'new-members': ['Who is in? Add yourself too.', 'Кто участвует? Себя тоже добавьте.'],
  name: ['Name', 'Имя'],
  'add-member': ['Add another person', 'Добавить человека'],
  remove: ['Remove', 'Убрать'],
  'names-note': ['Only you see the names.', 'Имена видите только вы.'],
  each: ['each', 'с каждого'],
  create: ['Create the fund', 'Создать сбор'],
  creating: ['Creating, about 10 seconds…', 'Создаём, около 10 секунд…'],

  // A fund
  loading: ['Reading the Zcash network. This takes about 15 seconds.', 'Читаем сеть Zcash. Это займёт около 15 секунд.'],
  updating: ['Shown as you last saw it. Checking for news…', 'Показано то, что было в прошлый раз. Проверяем новое…'],
  'as-of': ['Checked on the Zcash network at', 'Сверено с сетью Zcash в'],
  'cannot-read': ['The Zcash network does not answer. Trying again…', 'Сеть Zcash не отвечает. Пробуем ещё раз…'],
  'of-goal': ['collected of', 'собрано из'],
  'left-in-pot': ['left in the pot', 'осталось в котле'],
  'state-open': ['Collecting until', 'Собираем до'],
  'state-funded': ['The goal is reached. The organizer can pay for things now.', 'Сумма собрана. Организатор может тратить деньги.'],
  'state-missed': ['The goal was not reached in time. The organizer should send the money back.', 'Сумма к сроку не собрана. Организатор должен вернуть деньги.'],
  'state-refunded': ['The goal was not reached, and everyone has been refunded.', 'Сумма не собрана, всем вернули деньги.'],
  'pot-label': ['The pot', 'Котёл'],
  alarm: ['Something is wrong in this fund', 'В этом сборе что-то не так'],
  'alarm-ask': ['Ask the organizer about it.', 'Спросите об этом организатора.'],
  'bad-balance': ['The money in, less the money out, does not match what is left.', 'Поступления за вычетом трат не равны остатку.'],
  'bad-explained': ['Money was taken out without a reason.', 'Деньги забрали и не указали причину.'],
  'bad-goal-first': ['Money was spent before the goal was reached.', 'Деньги потратили раньше, чем собрали сумму.'],
  'bad-refunds': ['Someone was sent back more than they gave.', 'Кому-то вернули больше, чем он дал.'],
  checks: ['Everything adds up', 'Всё сходится'],
  'checks-failed': ['What was checked', 'Что проверено'],
  'ok-balance': ['Money in, less money out, equals what is left', 'Поступления за вычетом трат равны остатку'],
  'ok-explained': ['Every payment out has a reason', 'У каждой траты есть причина'],
  'ok-goal-first': ['Nothing was spent before the goal was reached', 'До нужной суммы ничего не тратили'],
  'ok-refunds': ['Nobody was sent back more than they gave', 'Никому не вернули больше, чем он дал'],
  'checked-by': ['Your browser worked this out from the Zcash network itself, up to block', 'Это посчитал ваш браузер по данным самой сети Zcash, до блока'],
  'check-without-site': ['To check it without this site, download the source code and run this command.', 'Чтобы проверить без этого сайта, скачайте исходный код и запустите эту команду.'],
  'copy-command': ['Copy the command', 'Скопировать команду'],
  payments: ['Payments', 'Платежи'],
  'no-payments': ['Nothing yet. Payments show up here about a minute after they are sent.', 'Пока пусто. Платёж появится здесь примерно через минуту после отправки.'],
  pending: ['on its way', 'в пути'],
  receipt: ['What outsiders see', 'Что видят посторонние'],
  'other-income': ['A payment from outside the group', 'Платёж не от участника'],
  'refund-to': ['Back to', 'Возврат:'],
  fee: ['Network fee', 'Комиссия сети'],
  unexplained: ['No reason given', 'Причина не указана'],
  member: ['Member', 'Участник'],
  you: ['You', 'Вы'],

  // Organizer
  'keep-link': ['Save your control link now', 'Сохраните ссылку управления'],
  'keep-link-more': [
    'It is the only way back to this fund from another device, and nobody can restore it, including us. Whoever has it can take the money, so keep it to yourself.',
    'Только по ней можно открыть этот сбор с другого устройства, и восстановить её не сможет никто, даже мы. Тот, у кого она есть, может забрать деньги, поэтому никому её не давайте.',
  ],
  control: ['Your control link', 'Ваша ссылка управления'],
  'copy-control': ['Copy my control link', 'Скопировать ссылку управления'],
  'link-kept': ['I have saved it', 'Сохранено'],
  members: ['Who is in', 'Кто участвует'],
  'members-note': ['Send each person their own link. It shows the fund and how to pay, and it cannot spend.', 'Отправьте каждому его личную ссылку. По ней видно сбор и как заплатить, но тратить нельзя.'],
  'copy-link': ['Copy link', 'Скопировать ссылку'],
  'send-link': ['Send link', 'Отправить ссылку'],
  'open-member': ['Open', 'Открыть'],
  paid: ['paid', 'сдано'],
  'not-paid': ['not paid yet', 'пока не сдано'],
  'got-back': ['got back', 'возвращено'],
  spend: ['Pay for something', 'Заплатить за что-то'],
  'spend-for': ['What for?', 'За что?'],
  'spend-for-example': ['Bus tickets', 'Билеты на автобус'],
  'spend-amount': ['How much, TAZ?', 'Сколько, TAZ?'],
  'spend-to': ['To which Zcash address?', 'На какой адрес Zcash?'],
  'spend-note': ['Everyone in the fund will see the amount and the reason.', 'Сумму и причину увидят все участники.'],
  pay: ['Pay', 'Заплатить'],
  sending: ['Sending, up to a minute…', 'Отправляем, до минуты…'],
  sent: ['Sent. It is confirmed in about a minute.', 'Отправлено. Подтверждение придёт примерно через минуту.'],
  cancel: ['Cancel', 'Отмена'],
  'confirm-pay': ['Pay from the fund?', 'Заплатить из сбора?'],
  'confirm-once': ['This cannot be undone.', 'Отменить это будет нельзя.'],
  refund: ['Give the money back', 'Верните деньги'],
  'refund-more': ['Everyone gets back what they gave, less a share of the network fee.', 'Каждый получит то, что дал, за вычетом доли комиссии сети.'],
  'refund-missing': ['Some people left no return address. Ask them for it, or leave the field empty and refund them later.', 'Некоторые не указали адрес для возврата. Спросите его или оставьте поле пустым и верните позже.'],
  'refund-button': ['Refund everyone', 'Вернуть всем'],
  'refund-wait': ['The refund is on its way.', 'Возврат уже в пути.'],

  // Member
  'your-turn': ['Your turn to chip in', 'Ваша очередь скинуться'],
  'how-much': ['How much, TAZ?', 'Сколько, TAZ?'],
  'even-share': ['An equal share is', 'Если поровну, то это'],
  'return-address': ['Your Zcash address, in case the money has to go back', 'Ваш адрес Zcash на случай возврата'],
  'return-note': ['It is hidden inside your payment. Without it, the organizer will have to ask you.', 'Он спрятан внутри вашего платежа. Без него организатору придётся вас спрашивать.'],
  'return-bad': ['This is not a shielded test network address. It should start with utest1.', 'Это не защищённый адрес тестовой сети. Он должен начинаться с utest1.'],
  'scan-title': ['Scan with your Zcash wallet', 'Отсканируйте кошельком Zcash'],
  'scan-more': ['The wallet must support the test network.', 'Кошелёк должен поддерживать тестовую сеть.'],
  'qr-alt': ['QR code with the payment', 'QR-код с платежом'],
  'open-wallet': ['Open my wallet app', 'Открыть приложение кошелька'],
  'copy-address': ['Copy the address', 'Скопировать адрес'],
  'no-wallet': ['No wallet? Pay with a test one', 'Нет кошелька? Заплатите тестовым'],
  'on-its-way': ['Your payment is on its way', 'Ваш платёж в пути'],
  'on-its-way-more': ['It counts once the network confirms it, usually in about a minute.', 'Он засчитается, когда сеть его подтвердит, обычно примерно через минуту.'],
  thanks: ['You have chipped in', 'Вы скинулись:'],
  'thanks-more': ['Come back to this link any time to see how the money is spent.', 'Заходите по этой ссылке в любое время и смотрите, как тратятся деньги.'],
  'pay-more': ['Chip in more', 'Добавить ещё'],
  'was-refunded': ['You got back', 'Вам вернули:'],
  'just-looking': ['You are looking at this fund without taking part.', 'Вы смотрите этот сбор, не участвуя в нём.'],

  // Test wallet
  'wallet-more': ['A small wallet inside this browser, for trying things out. Do not send real ZEC to it.', 'Маленький кошелёк внутри этого браузера, чтобы всё попробовать. Не отправляйте на него настоящие ZEC.'],
  'wallet-create': ['Open a test wallet', 'Открыть тестовый кошелёк'],
  'wallet-opening': ['Opening the test wallet…', 'Открываем тестовый кошелёк…'],
  'wallet-has': ['in the test wallet', 'в тестовом кошельке'],
  'wallet-coming': ['on its way', 'в пути'],
  'wallet-empty': ['The wallet is empty. Copy its address and ask for free coins. They arrive in a minute or two.', 'Кошелёк пуст. Скопируйте его адрес и попросите бесплатные монеты, они придут через пару минут.'],
  'wallet-faucet': ['Get free test coins', 'Получить бесплатные монеты'],
  'wallet-address': ['Address of the test wallet', 'Адрес тестового кошелька'],

  copied: ['Copied', 'Скопировано'],
  'not-copied': ['The browser did not allow copying. Select the text and copy it yourself.', 'Браузер не разрешил копирование. Выделите текст и скопируйте сами.'],
  failed: ['That did not work. Try again in a moment.', 'Не получилось. Попробуйте ещё раз чуть позже.'],
  'no-network': ['The Zcash network does not answer. Check your connection and try again.', 'Сеть Zcash не отвечает. Проверьте интернет и попробуйте ещё раз.'],
  'short-of-funds': ['There is not enough confirmed money for this amount and the network fee.', 'Подтверждённых денег не хватает на эту сумму и комиссию сети.'],
  'send-unclear': [
    'The payment may or may not have gone through. Wait a few minutes and look at the payments before you try again.',
    'Неизвестно, прошёл ли платёж. Подождите несколько минут и посмотрите на список платежей, прежде чем повторять.',
  ],
};

// The rules in lib/fund.mjs speak English. These are the same messages in Russian.
const RUSSIAN_RULES = [
  [/^Enter an amount.*/, 'Введите сумму, например 0.25, не больше 8 знаков после точки'],
  [/^The amount must be more.*/, 'Сумма должна быть больше нуля'],
  [/^Say what the money.*/, 'Напишите, за что платите'],
  [/^The reason is too long.*/, 'Причина не помещается в зашифрованный комментарий Zcash (512 байт)'],
  [/^This is not a Common Pot link.*/, 'Это не ссылка Общего котла, или часть её потерялась'],
  [/^This Common Pot link is damaged.*/, 'Эта ссылка повреждена. Попросите прислать её ещё раз'],
  [/^The name of the fund.*/, 'В названии сбора должно быть от 3 до 80 символов'],
  [/^The deadline must.*/, 'Срок должен быть в будущем'],
  [/^A fund needs 2.*/, 'В сборе должно быть от 2 до 50 участников'],
  [/^Member (\d+) has no name.*/, 'У участника $1 нет имени'],
  [/^The fund can spend only.*/, 'Тратить можно только после того, как собрана вся сумма'],
  [/^The fund holds only (.+)/, 'В сборе только $1'],
  [/^Refunds open when.*/, 'Возврат откроется, если сумма не будет собрана к сроку'],
  [/^There is nobody to refund.*/, 'Возвращать некому: нет ни одного адреса'],
  [/^The contributions are too small.*/, 'Взносы слишком малы, они не покрывают комиссию сети'],
  [/^The last payment is not.*/, 'Прошлый платёж ещё не подтверждён. Подождите минуту и попробуйте снова'],
];

const KEY = 'common-pot-language';
let current = localStorage.getItem(KEY) ?? (navigator.language.startsWith('ru') ? 'ru' : 'en');

export const language = () => current;
export function setLanguage(next) {
  current = next;
  localStorage.setItem(KEY, next);
}
export const text = (key) => WORDS[key]?.[current === 'ru' ? 1 : 0] ?? key;

// With these nothing was sent, so there is no doubt to warn about.
const CERTAIN = ['INSUFFICIENT_FUNDS', 'BAD_ADDRESS'];
const CODES = { BAD_ADDRESS: 'return-bad', INSUFFICIENT_FUNDS: 'short-of-funds', TRANSPORT_FAILED: 'no-network', TIMEOUT: 'no-network' };

/** What went wrong, in the reader's language. `fallback` is for failures the code does not know. */
export function explain(error, fallback = 'failed') {
  if (error?.friendly) {
    const rule = current === 'ru' && RUSSIAN_RULES.find(([pattern]) => pattern.test(error.message));
    return rule ? error.message.replace(...rule) : error.message;
  }
  console.error(error);
  return text(fallback === 'failed' || CERTAIN.includes(error?.code) ? CODES[error?.code] ?? fallback : fallback);
}
