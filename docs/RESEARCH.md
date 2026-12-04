# Orientation research

WeekZer0 started as a Lassonde-specific student and organizer app. The reusable guide keeps the welcome, schedule, locations, and campus resources. Student sign-in, private team codes, and the organizer database belong in a later institution-led pilot with its own data ownership.

| Example | What the school publishes | What the template supports |
| --- | --- | --- |
| [York University](https://www.yorku.ca/orientation/) | Fall and winter editions, academic orientation, college programming and student-service events | Independent edition dates and IDs, custom category labels, optional audience groups |
| [University of Toronto Scarborough](https://www.utsc.utoronto.ca/nextsteps/node/7) | Campus-wide transition activities plus some events requiring registration | Optional per-event registration, campus and venue fields |
| [University of Toronto Faculty of Information](https://ischool.utoronto.ca/newly-admitted-students/newly-admitted-undergraduate-students/) | Faculty sessions, online options, accessibility and student ID resources | Group filtering, detailed events, resource links and a first-week checklist |
| [Imagine UBC](https://students.ubc.ca/new-to-ubc/orientations/imagine-ubc/) | Faculty programming alongside university-wide events, group schedules and accessibility information | Shared events remain visible within group filters, with optional event-level accessibility text |
| [Humber International](https://humber.ca/international/student-life/orientation) | International orientation with campus resources and separate account-based communities | Public resources and links to school-owned services |

## How the guide assembles the schedule

The organizer enters campus-local dates and times, one record per session. The guide validates the date window, ordering, IDs, and public links. It sorts the events by local date and start time, groups them by day, and intersects the selected day, category, campus, and group. A group filter keeps events marked for everyone. A chosen feature can appear on the first screen even if it is on a later day. School editions have independent storage keys so a saved event in one edition does not affect another.

A small club can leave campuses, groups and external links blank. A large institution can publish multiple campuses in one guide or make independent copies per faculty and term. For an event spanning midnight, enter one session per calendar day. This first schema uses one campus time zone per edition and a single group and campus per event.

The visual direction is a student field guide. Large editorial type, one campus image, a featured event and a compact first-week checklist give the welcome page a clear reading order. The schedule and campus guide use straightforward lists instead of advertising layouts. Campus photography was generated for the fictional reference edition, and a school can swap in its own licensed photo. The navigation and checklist were informed by the [21st.dev gallery](https://21st.dev/community/components), with no gallery code imported.
