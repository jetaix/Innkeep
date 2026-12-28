import ExactAppModules
import Foundation

import struct ExactModules.CallContext

/// One request, its whole answer as text. Status 0 never comes back: no answer throws.
final class HttpModule: ExactModule {
  private let session: URLSession = {
    let configuration = URLSessionConfiguration.ephemeral
    configuration.httpCookieStorage = nil
    configuration.httpShouldSetCookies = false
    configuration.urlCache = nil
    return URLSession(configuration: configuration)
  }()

  func request(context: CallContext, args: LocalHttp_RequestArgs) async throws -> HttpReply {
    guard let url = URL(string: args.url), let scheme = url.scheme?.lowercased(),
      scheme == "https" || scheme == "http"
    else { throw URLError(.badURL) }
    var request = URLRequest(url: url)
    request.httpMethod = args.method
    request.timeoutInterval = max(1, args.timeoutMs / 1000)
    for header in args.headers { request.setValue(header.value, forHTTPHeaderField: header.name) }
    if let body = args.body { request.httpBody = Data(body.utf8) }
    let (data, response) = try await session.data(
      for: request, delegate: args.follow ? nil : StayPut())
    guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
    let headers = http.allHeaderFields.compactMap { key, value -> HttpHeader? in
      guard let name = key as? String else { return nil }
      return HttpHeader(name: name.lowercased(), value: "\(value)")
    }
    return HttpReply(
      status: Double(http.statusCode),
      url: http.url?.absoluteString ?? args.url,
      headers: headers,
      body: String(decoding: data, as: UTF8.self)
    )
  }
}

/// Hands a redirect back to the app instead of following it.
private final class StayPut: NSObject, URLSessionTaskDelegate {
  func urlSession(
    _ session: URLSession, task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest
  ) async -> URLRequest? {
    nil
  }
}
