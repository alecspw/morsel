import WidgetKit
import SwiftUI

// Reads the JSON snapshot the app stores under "snapshot" in the shared App Group (see src/lib/widgets.ts).
private let appGroup = "group.app.morsel.tracker"

struct Snapshot {
  var kcalEaten = 0.0, kcalGoal = 2000.0, kcalBurned = 0.0
  var fastStart: Date? = nil
  var fastTarget = 0.0

  static func load() -> Snapshot {
    var s = Snapshot()
    guard let raw = UserDefaults(suiteName: appGroup)?.string(forKey: "snapshot"),
          let d = try? JSONSerialization.jsonObject(with: Data(raw.utf8)) as? [String: Any] else { return s }
    s.kcalEaten = (d["kcalEaten"] as? NSNumber)?.doubleValue ?? 0
    s.kcalGoal = (d["kcalGoal"] as? NSNumber)?.doubleValue ?? 2000
    s.kcalBurned = (d["kcalBurned"] as? NSNumber)?.doubleValue ?? 0
    if let f = d["fast"] as? [String: Any], let st = f["start"] as? String {
      let iso = ISO8601DateFormatter()
      iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
      s.fastStart = iso.date(from: st) ?? ISO8601DateFormatter().date(from: st)
      s.fastTarget = (f["targetHours"] as? NSNumber)?.doubleValue ?? 0
    }
    return s
  }
}

struct Entry: TimelineEntry { let date: Date; let snap: Snapshot }

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { Entry(date: Date(), snap: Snapshot()) }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(Entry(date: Date(), snap: Snapshot.load())) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    // The app also calls reloadWidget() after each sync; the 30 min refresh is only a fallback.
    completion(Timeline(entries: [Entry(date: Date(), snap: Snapshot.load())], policy: .after(Date().addingTimeInterval(1800))))
  }
}

struct CaloriesView: View {
  let e: Entry
  var body: some View {
    let s = e.snap
    let left = Int((s.kcalGoal - s.kcalEaten + s.kcalBurned).rounded())
    let pct = s.kcalGoal > 0 ? min(1, max(0, s.kcalEaten / s.kcalGoal)) : 0
    VStack(alignment: .leading, spacing: 4) {
      Text("Morsel").font(.footnote.weight(.bold)).foregroundColor(.accentColor)
      Spacer()
      Text("\(abs(left))").font(.system(size: 34, weight: .heavy))
      Text(left >= 0 ? "kcal left" : "kcal over").font(.footnote).foregroundStyle(.secondary)
      ProgressView(value: pct).tint(.accentColor)
      Text("Eaten \(Int(s.kcalEaten.rounded())) / Goal \(Int(s.kcalGoal.rounded()))").font(.caption2).foregroundStyle(.secondary)
    }
  }
}

struct FastingView: View {
  let e: Entry
  var body: some View {
    let s = e.snap
    VStack(alignment: .leading, spacing: 4) {
      Text("Fasting").font(.footnote.weight(.bold)).foregroundColor(.accentColor)
      Spacer()
      if let start = s.fastStart {
        Text(start, style: .timer).font(.system(size: 30, weight: .heavy)).monospacedDigit()
        Text("of \(Int(s.fastTarget)) h").font(.footnote).foregroundStyle(.secondary)
      } else {
        Text("Not fasting").font(.title3.weight(.heavy))
        Text("Open Morsel to start").font(.footnote).foregroundStyle(.secondary)
      }
    }
  }
}

struct CaloriesWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "CaloriesWidget", provider: Provider()) { e in
      CaloriesView(e: e).containerBackground(.background, for: .widget)
    }
    .configurationDisplayName("Calories left")
    .description("Eaten, goal and calories left today")
    .supportedFamilies([.systemSmall])
  }
}

struct FastingWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "FastingWidget", provider: Provider()) { e in
      FastingView(e: e).containerBackground(.background, for: .widget)
    }
    .configurationDisplayName("Fasting")
    .description("Elapsed fasting time")
    .supportedFamilies([.systemSmall])
  }
}

@main
struct MorselWidgets: WidgetBundle {
  var body: some Widget {
    CaloriesWidget()
    FastingWidget()
  }
}
