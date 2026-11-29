> Historical versioned notes. **For V3.14 use `V3.14-AUDIT-AND-VALIDATION.md` and the root README.** Current defaults are locally bundled original UI motion studies, not external stock footage. Earlier test/build statements do not certify this release.

# Stock-video sources — V3.9



Researched 30 October 2026. Primary publisher pages and their download redirects were inspected. The footage is illustrative stock, not CoffeeCODEHub staff, products, or completed-client evidence.



Pexels license: https://www.pexels.com/legal-pages/license/ . The publisher permits use in websites/apps and modification; do not imply endorsement, misuse identifiable people or turn these files into a competing stock library. Check the current publisher terms before reuse. These assets are not described as public-domain/CC0.



**Availability:** New MP4 bytes could not be downloaded or decoded here. Exact observed direct URLs are configured for streaming; the empty cache manifest accurately reflects zero downloaded stock files. A URL may later change. Use the source page to update the registry if the publisher replaces it.



Run `npm run media:download` before deploying to store the files under frontend/public/media/stock; run `npm run media:check` to see the result. `--compact` uses FFmpeg when installed to remove audio and create smaller clips. The player uses only manifest-confirmed local paths and otherwise the publisher URL.



## Individual clips



### web — Man Working On Web Design

Creator: BuildWith Angga. Selection: Website layout and interface work.

Source: https://www.pexels.com/video/man-working-on-web-design-1350205/

Observed MP4: https://videos.pexels.com/video-files/1350205/1350205-hd_1920_1080_30fps.mp4

Cache path: `/media/stock/web.mp4`



### software — A Programmer Working on a Laptop Computer

Creator: Raddy. Selection: Code editing and software development.

Source: https://www.pexels.com/video/a-programmer-working-on-a-laptop-computer-13522186/

Observed MP4: https://videos.pexels.com/video-files/13522186/13522186-uhd_3840_2160_25fps.mp4

Cache path: `/media/stock/software.mp4`



### mobile — Man Searching At Applications On His Smartphone

Creator: Foysal Ahmed. Selection: Mobile application interaction.

Source: https://www.pexels.com/video/smartphone-mobile-phone-mobile-cell-phone-4201543/

Observed MP4: https://videos.pexels.com/video-files/4201543/4201543-hd_1920_1080_30fps.mp4

Cache path: `/media/stock/mobile.mp4`



### design — Graphic designer’s tablet

Creator: Jakub Zerdzicki. Selection: Digital design using a tablet.

Source: https://www.pexels.com/video/graphic-designer-s-tablet-16328807/

Observed MP4: https://videos.pexels.com/video-files/16328807/16328807-hd_1920_1080_25fps.mp4

Cache path: `/media/stock/design.mp4`



### wordpress — A person is using a laptop computer with a website on it

Creator: cottonbro studio. Selection: Website navigation, illustrative of a managed website; not a WordPress recording.

Source: https://www.pexels.com/video/a-person-is-using-a-laptop-computer-with-a-website-on-it-5076646/

Observed MP4: https://videos.pexels.com/video-files/5076646/5076646-uhd_4096_2160_25fps.mp4

Cache path: `/media/stock/wordpress.mp4`



### commerce — Browsing an Online Store

Creator: Polina Tankilevitch. Selection: Online storefront browsing.

Source: https://www.pexels.com/video/browsing-an-online-store-5585939/

Observed MP4: https://videos.pexels.com/video-files/5585939/5585939-hd_1920_1080_25fps.mp4

Cache path: `/media/stock/commerce.mp4`



### marketing — Looking at Graphs Using a Laptop

Creator: RDNE Stock project. Selection: Analytics and marketing performance charts.

Source: https://www.pexels.com/video/looking-at-graphs-using-a-laptop-7947507/

Observed MP4: https://videos.pexels.com/video-files/7947507/7947507-hd_1920_1080_30fps.mp4

Cache path: `/media/stock/marketing.mp4`



### branding — Person Holding Color Swatches

Creator: Kaboompics. Selection: Colour selection and visual identity direction.

Source: https://www.pexels.com/video/person-holding-color-swatches-4973185/

Observed MP4: https://videos.pexels.com/video-files/4973185/4973185-hd_1920_1080_30fps.mp4

Cache path: `/media/stock/branding.mp4`



### teamwork — People Checking Out the Programming in a Computer

Creator: Kampus Production. Selection: Developers collaborating on a code review.

Source: https://www.pexels.com/video/people-checking-out-the-programming-in-a-computer-8632606/

Observed MP4: https://videos.pexels.com/video-files/8632606/8632606-uhd_3840_2160_25fps.mp4

Cache path: `/media/stock/teamwork.mp4`



## Display and privacy

The player lazy-loads footage near the viewport, runs silently and loops while visible. A remote poster and MP4 request expose normal browser request metadata to the provider. Host the cached footage yourself for stronger delivery control. The WordPress selection illustrates website navigation; it is not represented as a recording of the WordPress dashboard.



About contains a small stock-footage disclosure. New/custom admin URLs override the matching default asset correctly; changing a source does not secretly keep the previous default video.



Legacy V3.8 studio-process/commerce-preview/mobile-preview files were image animations and are not used or included in this release. Original homepage background video and approved brand images remain from the user-supplied project.
