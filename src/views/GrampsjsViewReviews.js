import {css, html} from 'lit'

import '@material/web/list/list'
import '@material/web/list/list-item'
import '@material/web/button/text-button'
import '@material/web/button/outlined-button'
import '@material/web/select/outlined-select.js'
import '@material/web/select/select-option.js'
import {mdiCheck, mdiSourceCommit, mdiUndo} from '@mdi/js'

import '../components/GrampsjsPagination.js'
import '../components/GrampsjsIcon.js'

import {GrampsjsView} from './GrampsjsView.js'
import {GrampsjsStaleDataMixin} from '../mixins/GrampsjsStaleDataMixin.js'
import {changeIcons, countChanges} from './GrampsjsViewRevisions.js'
import {
  REVIEWS_URL,
  markReviewed,
  openRevisionFromReviews,
} from '../reviews.js'
import {fireEvent} from '../util.js'

// The roles whose changes are listed, as the API's max_role
const ROLE_CHOICES = [
  [3, 'Editors and contributors'],
  [2, 'Contributors only'],
]

export class GrampsjsViewReviews extends GrampsjsStaleDataMixin(GrampsjsView) {
  static get styles() {
    return [
      super.styles,
      css`
        p.intro {
          max-width: 46em;
          color: var(--grampsjs-body-font-color-70);
        }

        .toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin: 16px 0 24px 0;
        }

        p.none {
          color: var(--grampsjs-body-font-color-60);
        }

        md-list {
          padding: 0;
        }

        .row {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .changes {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-inline-end: 8px;
        }

        .change {
          position: relative;
          display: inline-flex;
        }

        .change grampsjs-icon {
          height: 22px;
          width: 22px;
          opacity: 0.9;
        }

        .counter {
          position: absolute;
          inset-inline-end: -8px;
          top: -6px;
          color: var(--grampsjs-color-icon);
          font-size: 11px;
          min-width: 14px;
          height: 14px;
          padding: 0 2px;
          box-sizing: border-box;
          line-height: 14px;
          font-weight: 600;
          background-color: var(--grampsjs-color-icon-background);
          border-radius: 100px;
          text-align: center;
        }

        @media (max-width: 768px) {
          .changes {
            display: none;
          }
        }
      `,
    ]
  }

  static get properties() {
    return {
      _data: {type: Array},
      _page: {type: Number},
      _pages: {type: Number},
      _pageSize: {type: Number},
      _maxRole: {type: Number},
      _busy: {type: Boolean},
    }
  }

  constructor() {
    super()
    this._data = []
    this._page = 1
    this._pages = -1
    this._pageSize = 20
    this._maxRole = 3
    this._busy = false
    this._totalCount = -1
  }

  render() {
    return html`
      <p class="intro">
        ${this._(
          'Changes made by relatives that nobody has reviewed yet. Keep a change to take it off this list, or open it to see the details and undo it.'
        )}
      </p>
      <div class="toolbar">
        <md-outlined-select
          label="${this._('Changes by')}"
          @change="${this._handleRoleChange}"
        >
          ${ROLE_CHOICES.map(
            ([role, label]) => html`<md-select-option
              value="${role}"
              ?selected="${role === this._maxRole}"
            >
              <div slot="headline">${this._(label)}</div>
            </md-select-option>`
          )}
        </md-outlined-select>
        ${this._data.length > 1
          ? html`<md-outlined-button
              ?disabled="${this._busy}"
              @click="${this._handleKeepAll}"
            >
              <grampsjs-icon
                slot="icon"
                path="${mdiCheck}"
                color="currentColor"
              ></grampsjs-icon>
              ${this._('Keep all on this page')}
            </md-outlined-button>`
          : ''}
      </div>

      ${this._totalCount === 0
        ? html`<p class="none">${this._('Nothing to review')}</p>`
        : ''}
      <md-list>
        ${this._data.map(txn => this._renderTransaction(txn))}
      </md-list>

      <grampsjs-pagination
        page="${this._page}"
        pages="${this._pages}"
        total="${this._totalCount}"
        pageSize="${this._pageSize}"
        @page:changed="${this._handlePageChanged}"
        .appState="${this.appState}"
      ></grampsjs-pagination>
    `
  }

  _renderTransaction(txn) {
    const counts = countChanges(txn.changes)
    return html`<md-list-item type="text">
      <div slot="headline">${this._(txn.description)}</div>
      <grampsjs-icon
        slot="start"
        path="${mdiSourceCommit}"
        color="var(--grampsjs-body-font-color-50)"
      ></grampsjs-icon>
      <div slot="supporting-text">
        <span class="user"
          >${txn.connection?.user
            ? txn.connection.user.full_name || txn.connection.user.name
            : this._('Unknown')}</span
        >
        &middot;
        <span class="time">${this._formatTime(txn.timestamp)}</span>
      </div>
      <div slot="end" class="row">
        <span class="changes">
          ${Object.keys(counts).map(key =>
            changeIcons[key]
              ? html`<span class="change">
                  <grampsjs-icon
                    path="${changeIcons[key]}"
                    color="var(--grampsjs-body-font-color-45)"
                  ></grampsjs-icon>
                  ${counts[key] > 1
                    ? html`<span class="counter">${counts[key]}</span>`
                    : ''}
                </span>`
              : ''
          )}
        </span>
        <md-text-button
          ?disabled="${this._busy}"
          @click="${() => this._handleKeep([txn.id])}"
        >
          <grampsjs-icon
            slot="icon"
            path="${mdiCheck}"
            color="currentColor"
          ></grampsjs-icon>
          ${this._('Keep')}
        </md-text-button>
        <md-text-button
          ?disabled="${this._busy}"
          @click="${() => this._handleOpen(txn.id)}"
        >
          <grampsjs-icon
            slot="icon"
            path="${mdiUndo}"
            color="currentColor"
          ></grampsjs-icon>
          ${this._('Review or undo')}
        </md-text-button>
      </div>
    </md-list-item>`
  }

  _formatTime(timestamp) {
    const options = {dateStyle: 'medium', timeStyle: 'short'}
    const date = new Date(timestamp * 1000)
    try {
      return date.toLocaleString(
        (this.appState?.i18n?.lang || 'en').replace('_', '-'),
        options
      )
    } catch {
      return date.toLocaleString('en', options)
    }
  }

  _handleOpen(transactionId) {
    openRevisionFromReviews(transactionId)
    fireEvent(this, 'nav', {path: `revision/${transactionId}`})
  }

  async _handleKeep(transactionIds) {
    this._busy = true
    const result = await markReviewed(this.appState, transactionIds, 'approved')
    this._busy = false
    if ('error' in result) {
      fireEvent(this, 'grampsjs:error', {message: result.error})
      return
    }
    // The last row of a later page moves the list back a page
    if (this._data.length <= transactionIds.length && this._page > 1) {
      this._page -= 1
    } else {
      this._fetchData()
    }
  }

  _handleKeepAll() {
    this._handleKeep(this._data.map(txn => txn.id))
  }

  _handleRoleChange(event) {
    const maxRole = Number(event.target.value)
    if (maxRole === this._maxRole) {
      return
    }
    this._maxRole = maxRole
    if (this._page === 1) {
      this._fetchData()
    } else {
      this._page = 1
    }
  }

  _handlePageChanged(event) {
    this._page = event.detail.page
  }

  async _fetchData() {
    this.loading = true
    const params = new URLSearchParams({
      page: this._page,
      pagesize: this._pageSize,
      max_role: this._maxRole,
    })
    const url = `${REVIEWS_URL}?${params}`
    this._url = url
    const data = await this.appState.apiGet(url)
    // A later page or filter change has started a newer request
    if (url !== this._url) {
      return
    }
    this.loading = false
    if ('data' in data) {
      this.error = false
      this._data = data.data
      // the header's value is a string
      this._totalCount = Number(data.total_count)
      this._pages = Math.ceil(this._totalCount / this._pageSize)
    } else if ('error' in data) {
      this.error = true
      this._errorMessage = data.error
    }
  }

  connectedCallback() {
    super.connectedCallback()
    // Changes by other users don't fire db:changed in this tab
    window.addEventListener('history:changed', this._boundHandleDbChanged)
  }

  disconnectedCallback() {
    window.removeEventListener('history:changed', this._boundHandleDbChanged)
    super.disconnectedCallback()
  }

  firstUpdated() {
    this._fetchData()
  }

  handleUpdateStaleData() {
    this._fetchData()
  }

  update(changed) {
    super.update(changed)
    if (changed.has('_page') && changed.get('_page') !== undefined) {
      this._fetchData()
    }
  }
}

window.customElements.define('grampsjs-view-reviews', GrampsjsViewReviews)
