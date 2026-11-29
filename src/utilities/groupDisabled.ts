/**
 * 묶는 컨트롤(`u-radio` · `u-select` · `u-button-group`)의 비활성을 항목(옵션 · 버튼)에 얹는 장부.
 *
 * 묶음이 막으면 모든 옵션이 막힌다. 그러나 **옵션 하나를 막은 작성자의 선언**은 묶음의 상태가 덮어쓰면 안 된다 —
 * `option.disabled = 묶음상태` 로 쓰면 개별 `<u-option disabled>` 가 무시되고(네이티브 라디오 · `<option>` 은 하나만
 * 막을 수 있다), 막힌 채 모인 옵션은 묶음을 풀어도 남는다. 막을 때 옵션 자신의 값을 기억하고, 풀 때 그 값으로 돌린다.
 */
export class GroupDisabled<T extends { disabled: boolean }> {
  private readonly own = new WeakMap<T, boolean>();

  /** `blocked` 면 옵션을 막고, 아니면 막기 전의 값으로 되돌린다(막은 적이 없으면 건드리지 않는다). */
  apply(option: T, blocked: boolean): void {
    if (blocked) {
      if (!this.own.has(option)) this.own.set(option, option.disabled);
      option.disabled = true;
    } else if (this.own.has(option)) {
      option.disabled = this.own.get(option)!;
      this.own.delete(option);
    }
  }
}
