export declare class NextResponse<T = unknown> extends Response {
  static json<B>(body: B, init?: ResponseInit): NextResponse<B>;
}
export declare class NextRequest extends Request {}
