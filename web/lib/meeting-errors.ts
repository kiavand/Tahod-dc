export function meetingError(message: string) {
  const has = (s: string) => message.includes(s)
  if (has('not_authenticated')) return 'دوباره وارد شوید.'
  if (has('forbidden_without_introducer'))
    return 'فقط بالاسری مسئول یا مدیر کل می‌تواند جلسه را بدون معرف ثبت کند.'
  if (has('forbidden')) return 'شما اجازه‌ی این کار را ندارید.'
  if (has('no_responsible_supervisor')) return 'برای این عضو هنوز بالاسری مسئول تعیین نشده است.'
  if (has('slot_taken')) return 'این ساعت همین الان رزرو شد. ساعت دیگری انتخاب کنید.'
  if (has('slot_unavailable')) return 'این ساعت دیگر آزاد نیست. ساعت دیگری انتخاب کنید.'
  if (has('start_in_past')) return 'این ساعت گذشته است.'
  if (has('reason_required')) return 'نوشتن دلیل الزامی است.'
  if (has('not_cancellable') || has('not_reschedulable')) return 'این جلسه دیگر قابل تغییر نیست.'
  if (has('not_found')) return 'جلسه پیدا نشد.'
  if (has('invalid_member') || has('invalid_supervisor') || has('invalid_introducer'))
    return 'اطلاعات کاربران این جلسه معتبر نیست. با مدیر کل تماس بگیرید.'
  return 'خطایی رخ داد: ' + message
}
