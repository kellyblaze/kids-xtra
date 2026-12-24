import { ImageResponse } from "next/og"

export const alt = "Kids Xtra: turn chores into Missions your kids actually do"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "#6d28d9",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", fontSize: 40, color: "#fcd34d" }}>Kids Xtra</div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 76, lineHeight: 1.1 }}>
          Turn chores into Missions your kids actually do
        </div>
        <div style={{ display: "flex", marginTop: 36, fontSize: 34, color: "#ede9fe" }}>
          Parent-controlled. No real money. First month free, card required.
        </div>
      </div>
    ),
    size,
  )
}
