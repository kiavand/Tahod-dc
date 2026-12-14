export function commitmentError(message: string) {
  const has = (s: string) => message.includes(s)
  if (has('forbidden_cancel')) return 'شما مجوز لغو تعهد را ندارید.'
  if (has('forbidden')) return 'شما اجازه‌ی این کار را ندارید.'
  if (has('not_authenticated')) return 'دوباره وارد شوید.'
  if (has('reason_required')) return 'نوشتن دلیل الزامی است.'
  if (has('title_required')) return 'عنوان تعهد را بنویسید.'
  if (has('invalid_dates')) return 'مهلت نمی‌تواند قبل از تاریخ شروع باشد.'
  if (has('commitment_cancelled')) return 'این تعهد لغو شده و وضعیتش قابل تغییر نیست.'
  if (has('invalid_status')) return 'وضعیت نامعتبر است.'
  if (has('inactive_user')) return 'حساب شما فعال نیست.'
  if (has('invalid_member')) return 'عضو معتبر و فعال نیست.'
  if (has('week_must_start_saturday')) return 'هفته باید از شنبه شروع شود.'
  if (has('not_found')) return 'مورد پیدا نشد. صفحه را تازه کنید.'
  return 'خطایی رخ داد: ' + message
}
