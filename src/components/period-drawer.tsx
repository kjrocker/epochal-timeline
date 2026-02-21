import { Show, onMount, onCleanup, createEffect } from "solid-js";
import { Period } from "../data/periods";

interface PeriodDrawerProps {
  period: Period | null;
  onClose: () => void;
}

/** Format a date for display */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  if (year < 0) {
    return `${Math.abs(year)} BCE`;
  }
  return `${year} CE`;
}

export function PeriodDrawer(props: PeriodDrawerProps) {
  let closeButtonRef: HTMLButtonElement | undefined;
  let previouslyFocusedElement: Element | null = null;

  // Handle escape key
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      props.onClose();
    }
  };

  // Focus management
  createEffect(() => {
    if (props.period) {
      // Store the previously focused element
      previouslyFocusedElement = document.activeElement;
      // Focus the close button when drawer opens
      setTimeout(() => closeButtonRef?.focus(), 0);
    } else if (previouslyFocusedElement instanceof HTMLElement) {
      // Return focus when drawer closes
      previouslyFocusedElement.focus();
      previouslyFocusedElement = null;
    }
  });

  onMount(() => {
    document.addEventListener("keydown", handleKeyDown);
  });

  onCleanup(() => {
    document.removeEventListener("keydown", handleKeyDown);
  });

  const isOpen = () => props.period !== null;

  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
      aria-hidden={!isOpen()}
      inert={isOpen() ? undefined : true}
      class={`sticky top-0 h-screen flex flex-col bg-white shadow-xl overflow-hidden transition-[width] duration-200 ease-out ${isOpen() ? "w-96" : "w-0"}`}
    >
      <Show when={props.period}>
        {(period) => (
          <>
            {/* Sticky header */}
            <header class="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
              <h2 id="drawer-title" class="text-lg font-semibold truncate pr-2">
                {period().name}
              </h2>
              <button
                ref={closeButtonRef}
                onClick={props.onClose}
                class="p-2 rounded-md hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label="Close drawer"
              >
                <svg
                  class="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </header>

            {/* Content */}
            <div class="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Dates */}
              <section>
                <h3 class="text-sm font-medium text-gray-500 mb-1">Period</h3>
                <p class="text-sm">
                  {formatDate(period().start)} - {formatDate(period().end)}
                </p>
                <p class="text-xs text-gray-500 mt-0.5">
                  ({period().startDate} - {period().endDate})
                </p>
              </section>

              {/* Type tags */}
              <Show when={period().type.length > 0}>
                <section>
                  <h3 class="text-sm font-medium text-gray-500 mb-1">Type</h3>
                  <div class="flex flex-wrap gap-1">
                    {period().type.map((t) => (
                      <span class="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs rounded-full">
                        {t}
                      </span>
                    ))}
                  </div>
                </section>
              </Show>

              {/* Continents */}
              <section>
                <h3 class="text-sm font-medium text-gray-500 mb-1">
                  Continents
                </h3>
                <div class="flex flex-wrap gap-1">
                  {period().continents.map((c) => (
                    <span class="px-2 py-0.5 bg-green-100 text-green-800 text-xs rounded-full">
                      {c}
                    </span>
                  ))}
                </div>
              </section>

              {/* Regions */}
              <Show when={period().regions.length > 0}>
                <section>
                  <h3 class="text-sm font-medium text-gray-500 mb-1">Regions</h3>
                  <div class="flex flex-wrap gap-1">
                    {period().regions.map((r) => (
                      <span class="px-2 py-0.5 bg-purple-100 text-purple-800 text-xs rounded-full">
                        {r}
                      </span>
                    ))}
                  </div>
                </section>
              </Show>

              {/* Description */}
              <section>
                <h3 class="text-sm font-medium text-gray-500 mb-1">
                  Description
                </h3>
                <p class="text-sm text-gray-700 leading-relaxed">
                  {period().description}
                </p>
              </section>

              {/* Wikipedia link */}
              <section>
                <a
                  href={period().wikipedia}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 hover:underline"
                >
                  <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12.09 13.119c-.936 1.932-2.217 4.548-2.853 5.728-.616 1.074-1.127.931-1.532.029-1.406-3.321-4.293-9.144-5.651-12.409-.251-.601-.441-.987-.619-1.139-.181-.15-.554-.24-1.122-.271C.103 5.033 0 4.982 0 4.898v-.455l.052-.045c.924-.005 5.401 0 5.401 0l.051.045v.434c0 .119-.075.176-.225.176l-.564.031c-.485.029-.727.164-.727.436 0 .135.053.33.166.601 1.082 2.646 4.818 10.521 4.818 10.521l.136.046 2.411-4.81-.482-1.067-1.658-3.264s-.318-.654-.428-.872c-.728-1.443-.712-1.518-1.447-1.617-.207-.023-.313-.05-.313-.149v-.468l.06-.045h4.292l.113.037v.451c0 .105-.076.15-.227.15l-.308.047c-.792.061-.661.381-.136 1.422l1.582 3.252 1.758-3.504c.293-.64.233-.801.111-.947-.07-.084-.305-.22-.812-.24l-.201-.021c-.052 0-.098-.015-.145-.051-.045-.031-.067-.076-.067-.129v-.427l.061-.045c1.247-.008 4.043 0 4.043 0l.059.045v.436c0 .121-.059.178-.193.178-.646.03-.782.095-1.023.439-.12.186-.375.589-.646 1.039l-2.301 4.273-.065.135 2.792 5.712.17.048 4.396-10.438c.154-.422.129-.722-.064-.895-.197-.172-.346-.273-.857-.295l-.42-.016c-.061 0-.105-.014-.152-.045-.043-.029-.072-.075-.072-.119v-.436l.059-.045h4.961l.041.045v.437c0 .119-.074.149-.209.149-.725.021-1.024.275-1.336.781-.252.418-.545.959-.878 1.652l-5.453 12.449c-.439.996-.771.924-1.216-.012-.994-2.082-2.549-5.471-3.254-7.063z" />
                  </svg>
                  Read more on Wikipedia
                </a>
              </section>
            </div>
          </>
        )}
      </Show>
    </aside>
  );
}
