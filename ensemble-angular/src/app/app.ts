// import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { FakeDataService } from './fake.api.service';
import { EuiButton } from '@ilecy/ensemble-ui/angular';

import { ThemePlaygroundComponent } from './theme-playground/theme-playground.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, EuiButton, ThemePlaygroundComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly title = signal('testington');

  public showClose = false;

  suggestions: string[] = [];
  searchQuery = '';

  onSearch() {
    this.fakeApi.getSuggestions(this.searchQuery).subscribe(data => {
      this.suggestions = data;
    });
  }

  constructor(private router: Router, private fakeApi: FakeDataService) {

    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd)
    ).subscribe((e) => {
      if (e.urlAfterRedirects === '/' || e.url === '/') {
        this.showClose = false;
      } else {
        this.showClose = true;
      }
    });
  }

  public async fetch() {
    return await fetch(`assets/icons/solid/home.svg`);
  }

  public async openButtons() {
    await this.fetch()
    this.router.navigateByUrl("button")
  }
  public openForms() {
    this.router.navigateByUrl("/forms")
  }
  public openInputs() {
    this.router.navigateByUrl("input")
  }
  public closeDoc() {
    this.router.navigateByUrl("")
  }
  public openIcons() {
    this.router.navigateByUrl("/icon")
  }
  public openAutoComplete() {
    this.router.navigateByUrl("/autocomplete")
  }
  public openBadge() {
    this.router.navigateByUrl("/badge")
  }
  public openDropdown() {
    this.router.navigateByUrl("/dropdown")
  }
  public openChips() {
    this.router.navigateByUrl("/chips")
  }
  public openCard() {
    this.router.navigateByUrl("/card")
  }
  public openCheckkbox() {
    this.router.navigateByUrl("/checkbox")
  }
  public openPaginator() {
    this.router.navigateByUrl("/paginator")
  }
  public openDialogue() {
    this.router.navigateByUrl("/dialogue")
  }
  public openProgressbar() {
    this.router.navigateByUrl("/progressbar")
  }
  public openSlider() {
    this.router.navigateByUrl("/slider")
  }
  public openSidenav() {
    this.router.navigateByUrl("/sidenav")
  }
  public openFonts() {
    this.router.navigateByUrl("/font")
  }
  public openStepper() {
    this.router.navigateByUrl("/stepper")
  }
  public openStat() {
    this.router.navigateByUrl("/stat")
  }
  public openCalendar() {
    this.router.navigateByUrl("/calendar")
  }
  public openDatepicker() {
    this.router.navigateByUrl("/datepicker")
  }
  public openFeed() {
    this.router.navigateByUrl("/feed")
  }
  public openSnackbar() {
    this.router.navigateByUrl("/snackbar")
  }
  public openTable() {
    this.router.navigateByUrl("/table")
  }
  public openTab() {
    this.router.navigateByUrl("/tab")
  }
  public openToggle() {
    this.router.navigateByUrl("/toggle")
  }
  public openTree() {
    this.router.navigateByUrl("/tree")
  }
  public openKnob() {
    this.router.navigateByUrl("/knob")
  }
  public openBreadcrumb() {
    this.router.navigateByUrl("/bread")
  }
  public openTextarea() {
    this.router.navigateByUrl("/textarea")
  }
  public openRadio() {
    this.router.navigateByUrl("/radio")
  }
  public openEmpty() {
    this.router.navigateByUrl("/empty")
  }
  public openColorPicker() {
    this.router.navigateByUrl("/color")
  }
}
