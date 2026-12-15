export function taskError(message: string) {
  const has = (s: string) => message.includes(s)
  if (has('not_authenticated')) return 'دوباره وارد شوید.'
  if (has('forbidden')) return 'شما اجازه‌ی این کار را ندارید.'
  if (has('invalid_titles')) return 'حداقل یک تعهد بنویسید (حداکثر ۳۰ مورد در هر بار).'
  if (has('title_too_long')) return 'عنوان هر تعهد حداکثر ۳۰۰ حرف باشد.'
  if (has('invalid_member')) return 'عضو معتبر و فعال نیست.'
  if (has('not_found')) return 'مورد پیدا نشد. صفحه را تازه کنید.'
  return 'خطایی رخ داد: ' + message
}
